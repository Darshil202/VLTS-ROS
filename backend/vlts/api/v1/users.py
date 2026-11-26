"""/api/v1/users extras (CRUD itself comes from the generic factory) + roles + audit log."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from vlts.api.crud import commit_or_409, fetch_one
from vlts.api.deps import require
from vlts.core.permissions import Action
from vlts.core.security import hash_password
from vlts.db.session import get_db
from vlts.models import RefreshToken, User
from vlts.schemas.auth import ResetPassword, SessionRead
from vlts.schemas.common import Message
from vlts.services import audit

router = APIRouter(prefix="/users", tags=["Users"])


def _user_or_404(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if u is None:
        raise HTTPException(404, "User not found")
    return u


@router.post("/{user_id}/reset-password", response_model=Message, operation_id="users_reset_password",
             summary="Admin sets a new password for a user (signs them out everywhere)")
def reset_password(user_id: int, body: ResetPassword, request: Request, db: Session = Depends(get_db),
                   admin: User = Depends(require("users", Action.UPDATE))):
    target = _user_or_404(db, user_id)
    target.password_hash = hash_password(body.new_password)
    for t in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))):
        t.revoked = True
    audit.record(db, admin, "reset_password", "users", user_id, request)
    commit_or_409(db)
    return Message(detail="Password reset")


@router.get("/{user_id}/sessions", response_model=list[SessionRead], operation_id="users_sessions",
            summary="List a user's refresh-token sessions")
def sessions(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require("users", Action.READ))):
    _user_or_404(db, user_id)
    return db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id).order_by(RefreshToken.id.desc()).limit(50)).all()


@router.delete("/{user_id}/sessions", status_code=204, operation_id="users_revoke_sessions",
               summary="Revoke all of a user's sessions")
def revoke_sessions(user_id: int, request: Request, db: Session = Depends(get_db),
                    admin: User = Depends(require("users", Action.UPDATE))):
    _user_or_404(db, user_id)
    for t in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))):
        t.revoked = True
    audit.record(db, admin, "revoke_sessions", "users", user_id, request)
    commit_or_409(db)
    return Response(status_code=204)
