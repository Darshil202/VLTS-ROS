"""/api/v1/auth/*  - login, refresh, logout, profile."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from vlts.api.crud import commit_or_409
from vlts.api.deps import get_current_user
from vlts.core.config import settings
from vlts.core.permissions import permissions_for_role
from vlts.core.security import (
    DUMMY_HASH, create_access_token, hash_password, hash_refresh_token, needs_rehash, new_refresh_token, verify_password,
)
from vlts.db.session import get_db
from vlts.db.types import utcnow
from vlts.models import RefreshToken, User
from vlts.schemas.auth import (
    ChangePasswordRequest, LoginRequest, MeResponse, ProfileUpdate, RefreshRequest, TokenResponse, UserRead,
)
from vlts.schemas.common import Message
from vlts.services import audit, ratelimit

router = APIRouter(prefix="/auth", tags=["Authentication"])

_BAD_LOGIN = HTTPException(401, "Incorrect email or password", headers={"WWW-Authenticate": "Bearer"})


def _issue_tokens(db: Session, user: User) -> TokenResponse:
    access, expires_in = create_access_token(user)
    raw, hashed = new_refresh_token()
    db.add(RefreshToken(user_id=user.id, token_hash=hashed, expires_at=utcnow() + timedelta(days=settings.refresh_token_days)))
    return TokenResponse(access_token=access, refresh_token=raw, expires_in=expires_in, user=UserRead.model_validate(user))


def _revoke_all(db: Session, user_id: int) -> None:
    for t in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))):
        t.revoked = True


def _authenticate(db: Session, request: Request, email: str, password: str) -> TokenResponse:
    email = email.strip().lower()
    ip = audit.client_ip(request) or "unknown"
    keys = (f"email:{email}", f"ip:{ip}")
    ratelimit.check_login_allowed(*keys)

    user = db.scalar(select(User).where(User.email == email))
    valid = verify_password(user.password_hash if user else DUMMY_HASH, password)
    if not (user and valid and user.is_active and not user.is_deleted):
        ratelimit.register_failure(*keys)
        audit.record(db, None, "login_failed", "users", user.id if user else None, request, user_id=user.id if user else None)
        db.commit()
        raise _BAD_LOGIN  # same message whether the e-mail exists, the password is wrong or the user is inactive

    ratelimit.clear(*keys)
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    user.last_login = utcnow()
    db.execute(delete(RefreshToken).where(RefreshToken.expires_at < utcnow() - timedelta(days=1)))  # housekeeping
    tokens = _issue_tokens(db, user)
    audit.record(db, user, "login", "users", user.id, request)
    commit_or_409(db)
    return tokens


@router.post("/login", response_model=TokenResponse, operation_id="auth_login", summary="Log in (JSON) - used by Angular")
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    return _authenticate(db, request, body.email, body.password)


@router.post("/token", response_model=TokenResponse, operation_id="auth_token", include_in_schema=True,
             summary="Log in (OAuth2 form) - used by the Swagger 'Authorize' button")
def login_form(request: Request, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    return _authenticate(db, request, form.username, form.password)  # form field is called "username"; put the e-mail there


@router.post("/refresh", response_model=TokenResponse, operation_id="auth_refresh",
             summary="Swap a refresh token for a new access token + new refresh token (rotation)")
def refresh(body: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(body.refresh_token)))
    if row is None:
        raise HTTPException(401, "Invalid refresh token")
    if row.revoked:
        # A used/revoked token came back: it may have been stolen. Kill every session of that user.
        _revoke_all(db, row.user_id)
        audit.record(db, None, "refresh_token_reuse", "users", row.user_id, request, user_id=row.user_id)
        db.commit()
        raise HTTPException(401, "Refresh token already used or revoked. Please log in again.")
    if row.expires_at <= utcnow():
        raise HTTPException(401, "Refresh token expired. Please log in again.")
    user = db.get(User, row.user_id)
    if user is None or not user.is_active or user.is_deleted:
        raise HTTPException(401, "User is not active")
    row.revoked = True  # one-time use
    tokens = _issue_tokens(db, user)
    commit_or_409(db)
    return tokens


@router.post("/logout", status_code=204, operation_id="auth_logout", summary="Revoke a refresh token")
def logout(body: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(body.refresh_token)))
    if row and not row.revoked:
        row.revoked = True
        audit.record(db, None, "logout", "users", row.user_id, request, user_id=row.user_id)
        db.commit()
    return Response(status_code=204)  # always 204: do not reveal whether the token existed


@router.post("/logout-all", status_code=204, operation_id="auth_logout_all", summary="Revoke all my sessions")
def logout_all(request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _revoke_all(db, user.id)
    audit.record(db, user, "logout_all", "users", user.id, request)
    commit_or_409(db)
    return Response(status_code=204)


@router.get("/me", response_model=MeResponse, operation_id="auth_me",
            summary="Who am I + what may I do (drives menu items in Angular)")
def me(user: User = Depends(get_current_user)):
    return MeResponse(user=UserRead.model_validate(user), permissions=permissions_for_role(user.role))


@router.patch("/me", response_model=UserRead, operation_id="auth_update_me", summary="Update my own name / phone")
def update_me(body: ProfileUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    for k, v in body.model_dump(exclude_unset=True).items():
        if k == "name" and v is None:
            continue
        setattr(user, k, v)
    commit_or_409(db)
    return user


@router.post("/change-password", response_model=Message, operation_id="auth_change_password",
             summary="Change my password (signs out my other sessions)")
def change_password(body: ChangePasswordRequest, request: Request, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    if not verify_password(user.password_hash, body.current_password):
        raise HTTPException(400, "Current password is incorrect")
    if body.current_password == body.new_password:
        raise HTTPException(422, "New password must be different")
    user.password_hash = hash_password(body.new_password)
    _revoke_all(db, user.id)
    audit.record(db, user, "change_password", "users", user.id, request)
    commit_or_409(db)
    return Message(detail="Password changed. Please log in again on other devices.")
