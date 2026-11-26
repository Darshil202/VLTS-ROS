from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, StringConstraints
from typing import Annotated

from vlts.schemas.common import Email, ORMModel, Phone

Password = Annotated[str, StringConstraints(min_length=10, max_length=128)]


class LoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: Password


class UserRead(ORMModel):
    id: int
    name: str
    email: str
    phone: Optional[str]
    role: str  # role slug, e.g. "planner"
    role_id: int
    godown_id: Optional[int]
    transporter_id: Optional[int]
    is_active: bool
    is_deleted: bool
    last_login: Optional[datetime]
    created_at: datetime
    updated_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: UserRead


class MeResponse(BaseModel):
    user: UserRead
    permissions: dict[str, list[str]]  # resource -> ["read", "create", ...]  (for show/hide in Angular)


class ProfileUpdate(BaseModel):
    name: Optional[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]] = None
    phone: Optional[Phone] = None


class UserCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    email: Email
    phone: Optional[Phone] = None
    password: Password
    role_id: int
    godown_id: Optional[int] = None
    transporter_id: Optional[int] = None
    is_active: bool = True


class UserUpdate(BaseModel):
    name: Optional[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]] = None
    email: Optional[Email] = None
    phone: Optional[Phone] = None
    role_id: Optional[int] = None
    godown_id: Optional[int] = None
    transporter_id: Optional[int] = None
    is_active: Optional[bool] = None


class ResetPassword(BaseModel):
    new_password: Password


class RoleRead(ORMModel):
    id: int
    name: str
    description: Optional[str]
    created_at: datetime
    updated_at: datetime


class RoleUpdate(BaseModel):
    description: Optional[str] = None


class SessionRead(ORMModel):
    id: int
    created_at: datetime
    expires_at: datetime
    revoked: bool


class AuditLogRead(ORMModel):
    id: int
    user_id: Optional[int]
    action: str
    entity: Optional[str]
    entity_id: Optional[int]
    timestamp: datetime
    ip: Optional[str]
