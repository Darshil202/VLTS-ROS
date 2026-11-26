"""
VLTS Route Intelligence API.   uvicorn main:app

  /api/v1/...      the real API (JWT auth + roles), see /api/docs
  /api/health      public health check
  /api/godowns, /api/route   legacy public endpoints for web/index.html (ENABLE_LEGACY_ENDPOINTS)
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from vlts.api.router import api_v1
from vlts.api.v1 import legacy
from vlts.core.config import settings
from vlts.db.session import engine


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate()  # refuses to start with a missing / weak JWT secret
    yield


app = FastAPI(
    title="VLTS Route Intelligence API",
    version="1.0.0",
    description="Log in at `/api/v1/auth/login`, then send `Authorization: Bearer <access_token>`.",
    docs_url="/api/docs", redoc_url="/api/redoc", openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"],
    expose_headers=["Retry-After"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.get("/api/health", tags=["Meta"], operation_id="health")
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}


app.include_router(api_v1)
if settings.enable_legacy_endpoints:
    app.include_router(legacy.router)
