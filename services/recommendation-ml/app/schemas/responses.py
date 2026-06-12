from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field


class ApiResponse(BaseModel):
    """Unified API response wrapper (matches Java ApiResponse convention)."""

    success: bool
    message: str | None = None
    data: Any = None
    error: dict | None = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @classmethod
    def ok(cls, data=None, message=None):
        return cls(success=True, data=data, message=message)

    @classmethod
    def fail(cls, message: str, error: dict | None = None):
        return cls(success=False, message=message, error=error)


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    database_connected: bool
    redis_connected: bool = False
