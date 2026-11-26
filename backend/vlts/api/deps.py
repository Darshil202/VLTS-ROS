"""Authentication (who are you?) and authorization (are you allowed?) dependencies."""
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from vlts.core.permissions import PERMISSIONS, Action
from vlts.core.roles import GODOWN_SCOPED, TRANSPORTER_SCOPED
from vlts.core.security import decode_access_token
from vlts.db.session import get_db
from vlts.models import User

# tokenUrl lets the Swagger "Authorize" button log in through the form endpoint
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)

_UNAUTHORIZED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not authenticated or token expired",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(token: str | None = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    """401 unless a valid access token for an active, non-deleted user is supplied.
    The user (and role) is re-read from the database on every request, so deactivating a user
    or changing their role takes effect immediately, not when the token expires."""
    if not token:
        raise _UNAUTHORIZED
    try:
        claims = decode_access_token(token)
        user_id = int(claims["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise _UNAUTHORIZED
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active or user.is_deleted:
        raise _UNAUTHORIZED
    return user


def require(resource: str, action: Action):
    """403 unless the user's role may perform `action` on `resource` (see core/permissions.py)."""
    allowed = PERMISSIONS[resource][action]

    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You do not have permission to perform this action")
        return user

    return checker


def validate_role_scope(role_name: str, godown_id, transporter_id) -> None:
    """A godown manager must belong to a godown, a transporter to a transporter, nobody else to either."""
    if role_name in GODOWN_SCOPED:
        if godown_id is None:
            raise HTTPException(422, f"Role '{role_name}' requires godown_id")
        if transporter_id is not None:
            raise HTTPException(422, f"Role '{role_name}' must not have transporter_id")
    elif role_name in TRANSPORTER_SCOPED:
        if transporter_id is None:
            raise HTTPException(422, f"Role '{role_name}' requires transporter_id")
        if godown_id is not None:
            raise HTTPException(422, f"Role '{role_name}' must not have godown_id")
    elif godown_id is not None or transporter_id is not None:
        raise HTTPException(422, f"Role '{role_name}' must not be tied to a godown or transporter")
