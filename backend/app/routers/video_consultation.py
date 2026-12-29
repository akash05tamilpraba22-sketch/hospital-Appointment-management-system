"""Authenticated WebRTC video consultation rooms and WebSocket signaling."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
import jwt
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.deps import require_authenticated
from app.core.security import decode_access_token, generate_secure_token, hash_opaque_token
from app.models.models import Appointment, ConsultationType, Doctor, Patient, User, UserRole, VideoConsultation
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/video", tags=["Video Consultation"])


def _is_participant(appt: Appointment, user: User, db: Session) -> bool:
    if user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == user.id).first()
        return bool(patient and appt.patient_id == patient.id)
    if user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        return bool(doctor and appt.doctor_id == doctor.id)
    return False


@router.post("/appointments/{appointment_id}/room")
def get_or_create_room(
    appointment_id: str,
    current_user: User = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    if not _is_participant(appt, current_user, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to join this consultation room")
    if appt.consultation_type != ConsultationType.VIDEO:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Appointment is not scheduled as a video consultation")

    room = db.query(VideoConsultation).filter(VideoConsultation.appointment_id == appt.id).first()
    now = datetime.now(timezone.utc)
    if not room:
        room_ref = generate_secure_token(24)
        room = VideoConsultation(
            appointment_id=appt.id,
            room_token_hash=hash_opaque_token(room_ref),
            room_reference=room_ref,
            expires_at=now + timedelta(hours=4),
            recording_enabled=False,
        )
        db.add(room)
        db.commit()
        db.refresh(room)

    if room.expires_at < now or not room.is_active:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Consultation room has expired")

    return {
        "room_reference": room.room_reference,
        "appointment_id": appt.id,
        "expires_at": room.expires_at.isoformat(),
        "recording_enabled": False,
        "signaling_path": f"/api/v1/video/ws/{room.room_reference}",
    }


@router.websocket("/ws/{room_reference}")
async def video_signaling_ws(
    websocket: WebSocket,
    room_reference: str,
    token: str = Query(...),
):
    db = SessionLocal()
    try:
        try:
            payload = decode_access_token(token)
        except jwt.PyJWTError:
            await websocket.close(code=4401)
            return

        user = db.query(User).filter(User.id == payload.get("sub"), User.is_active == True).first()  # noqa: E712
        room = db.query(VideoConsultation).filter(VideoConsultation.room_reference == room_reference).first()
        if not user or not room or room.expires_at < datetime.now(timezone.utc):
            await websocket.close(code=4403)
            return

        appt = db.query(Appointment).filter(Appointment.id == room.appointment_id).first()
        if not appt or not _is_participant(appt, user, db):
            await websocket.close(code=4403)
            return

        await ws_manager.connect_video(room_reference, websocket)
        await ws_manager.relay_video_signal(
            room_reference,
            websocket,
            {"event": "peer:joined", "role": user.role.value},
        )
        while True:
            data = await websocket.receive_json()
            await ws_manager.relay_video_signal(room_reference, websocket, data)
    except WebSocketDisconnect:
        ws_manager.disconnect_video(room_reference, websocket)
    finally:
        db.close()
