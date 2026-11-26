from fastapi import Request
from sqlalchemy.orm import Session

from vlts.models import AuditLog


def client_ip(request: Request | None) -> str | None:
    # uvicorn runs with --proxy-headers, so this is the real client IP behind nginx
    return request.client.host if request and request.client else None


def record(db: Session, user, action: str, entity: str | None, entity_id: int | None, request: Request | None = None,
           *, user_id: int | None = None) -> None:
    """Adds an audit row to the current transaction (committed together with the change it describes)."""
    db.add(AuditLog(user_id=user.id if user else user_id, action=action, entity=entity, entity_id=entity_id,
                    ip=client_ip(request)))
