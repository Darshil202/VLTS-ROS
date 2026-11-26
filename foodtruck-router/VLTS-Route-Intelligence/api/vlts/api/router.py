from fastapi import APIRouter

from vlts.api.v1 import auth, planner, resources, special, users

api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(auth.router)
api_v1.include_router(users.router)      # extras first: /users/{id}/sessions etc.
api_v1.include_router(special.router)
api_v1.include_router(planner.router)
for r in resources.build_routers():
    api_v1.include_router(r)
