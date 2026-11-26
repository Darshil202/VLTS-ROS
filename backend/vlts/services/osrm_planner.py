"""Route search against OSRM + short dispatch brief from Ollama. This is the original api/main.py logic, moved here unchanged
so both the authenticated endpoint and the legacy /api/route endpoint share it."""
import json
from collections import defaultdict

import httpx
from fastapi import HTTPException

from vlts.core.config import settings

CACHE: dict = {}


def top_roads(steps, n=3):
    d = defaultdict(float)
    for s in steps:
        if s.get("name"):
            d[s["name"]] += s["distance"]
    return [k for k, _ in sorted(d.items(), key=lambda x: -x[1])[:n]]


def score(minutes, km):
    # lower is better; tune weights as you learn from real trips
    return round(minutes + 0.05 * km, 2)


async def make_brief(routes, a, b):
    facts = [{"name": r["label"], "minutes": r["minutes"], "km": r["km"], "main_roads": r["main_roads"]} for r in routes]
    prompt = (
        f"Write a 3-sentence dispatch brief for a food truck driver going from {a} to {b}. "
        "Use ONLY the numbers and roads in this JSON. Recommend the first route, "
        f"and say how it differs from the others.\n{json.dumps(facts)}"
    )
    try:
        async with httpx.AsyncClient(timeout=60) as c:
            r = await c.post(f"{settings.ollama_url}/api/generate", json={
                "model": settings.ollama_model, "prompt": prompt, "stream": False, "options": {"temperature": 0.2}})
            return r.json().get("response", "").strip()
    except Exception:
        return None  # dashboard still works without the AI brief


async def find_routes(key, a: dict, b: dict, brief: bool = True):
    """a / b are dicts with name, lat, lon. `key` is only used for caching."""
    if key in CACHE and (CACHE[key]["brief"] or not brief):
        return CACHE[key]
    url = f"{settings.osrm_url}/route/v1/driving/{a['lon']},{a['lat']};{b['lon']},{b['lat']}"
    params = {"alternatives": "3", "overview": "full", "geometries": "geojson", "steps": "true"}
    try:
        async with httpx.AsyncClient(timeout=30) as c:
            data = (await c.get(url, params=params)).json()
    except Exception:
        raise HTTPException(503, "Routing engine not reachable")
    if data.get("code") != "Ok":
        raise HTTPException(404, f"No route: {data.get('code')}")

    routes = []
    for r in data["routes"]:
        minutes, km = round(r["duration"] / 60, 1), round(r["distance"] / 1000, 1)
        routes.append({
            "minutes": minutes, "km": km, "score": score(minutes, km),
            "main_roads": top_roads(s for l in r["legs"] for s in l["steps"]),
            "geometry": r["geometry"],
        })
    routes.sort(key=lambda x: x["score"])
    for i, r in enumerate(routes):
        r["label"] = f"Route {chr(65 + i)}"
        r["best"] = i == 0
    result = {"from": a["name"], "to": b["name"], "routes": routes,
              "brief": await make_brief(routes, a["name"], b["name"]) if brief else None}
    CACHE[key] = result
    return result
