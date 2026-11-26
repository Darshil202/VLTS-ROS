from datetime import datetime

from sqlalchemy import Boolean, Integer, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from vlts.db.types import UTCDateTime, utcnow


class Base(DeclarativeBase):
    pass


class IdMixin:
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow, nullable=False)


class SoftDeleteMixin:
    """Rows are hidden, never removed (schema section 1)."""
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("0"), nullable=False)
