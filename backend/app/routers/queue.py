"""Digital queue management with unique token ordering and WebSocket updates."""
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_authenticated, require_doctor_or_admin
from app.models.models import Doctor, QueueStatus, QueueToken, User, UserRole
from app.schemas.schemas import QueueStatusUpdate, QueueTokenOut
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/queue", tags=["Digital Queue"])


@router.get("", response_model=List[QueueTokenOut])
def list_queue(
    department_id: Optional[str] = Query(default=None),
    queue_date: Optional[date] = Query(default=None),
    _: User = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    target_date = queue_date or date.today()
    q = db.query(QueueToken).filter(QueueToken.queue_date == target_date)
    if department_id:
        q = q.filter(QueueToken.department_id == department_id)
    return q.order_by(QueueToken.token_number.asc()).all()


@router.patch("/{token_id}", response_model=QueueTokenOut)
async def update_queue_status(
    token_id: str,
    payload: QueueStatusUpdate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    token = db.query(QueueToken).filter(QueueToken.id == token_id).first()
    if not token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Queue token not found")

    if current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor or token.doctor_id != doctor.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to update this queue token")

    token.status = payload.status
    if payload.status in (QueueStatus.CALLED, QueueStatus.IN_CONSULTATION):
        token.called_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(token)

    await ws_manager.broadcast_queue(
        token.department_id,
        {
            "event": "queue:updated",
            "token_id": token.id,
            "token_code": token.token_code,
            "status": token.status.value,
        },
    )
    return token
