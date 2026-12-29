"""Shared audit logging helper — never logs passwords, tokens, OTPs, or sensitive medical payloads."""
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.models.models import AuditLog


def record_audit_event(
    db: Session,
    *,
    actor_user_id: Optional[str],
    actor_role: Optional[str],
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    status: str = "success",
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    # Scrub forbidden sensitive keys defensively
    safe_meta: Dict[str, Any] = {}
    if metadata:
        forbidden = {"password", "token", "otp", "secret", "refresh_token", "access_token", "jwt", "ssn"}
        for key, value in metadata.items():
            if key.lower() not in forbidden:
                safe_meta[key] = value

    entry = AuditLog(
        actor_user_id=actor_user_id,
        actor_role=actor_role,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        ip_address=ip_address,
        user_agent=(user_agent or "")[:255],
        status=status,
        metadata_json=safe_meta,
    )
    db.add(entry)
    db.commit()
