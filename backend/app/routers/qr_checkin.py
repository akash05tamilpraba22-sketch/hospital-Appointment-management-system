"""One-time CSPRNG QR code appointment check-in with zero PHI embedded."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.audit import record_audit_event
from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_client_ip, require_doctor_or_admin, require_patient
from app.core.security import generate_secure_token, hash_opaque_token
from app.models.models import Appointment, AppointmentStatus, Patient, QRCheckin, User
from app.schemas.schemas import QRGenerateOut, QRVerifyRequest
from app.services.qr_service import render_qr_png_base64

router = APIRouter(prefix="/qr-checkin", tags=["QR Check-In"])
settings = get_settings()


@router.post("/appointments/{appointment_id}/generate", response_model=QRGenerateOut)
def generate_qr_pass(
    appointment_id: str,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not patient or not appt or appt.patient_id != patient.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this appointment")

    if appt.status not in (AppointmentStatus.CONFIRMED, AppointmentStatus.CHECKED_IN):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="QR pass is only available for confirmed appointments")

    existing = db.query(QRCheckin).filter(QRCheckin.appointment_id == appt.id).first()
    raw_token = generate_secure_token(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.QR_TOKEN_EXPIRE_HOURS)

    if existing and existing.is_used:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This appointment has already been checked in")

    if existing:
        existing.token_hash = hash_opaque_token(raw_token)
        existing.expires_at = expires_at
        record = existing
    else:
        record = QRCheckin(
            appointment_id=appt.id,
            token_hash=hash_opaque_token(raw_token),
            expires_at=expires_at,
        )
        db.add(record)

    db.commit()
    db.refresh(record)
    return QRGenerateOut(
        appointment_id=appt.id,
        reference_code=appt.reference_code,
        token=raw_token,
        qr_image_base64=render_qr_png_base64(raw_token),
        expires_at=record.expires_at,
        is_used=record.is_used,
    )


@router.post("/verify")
def verify_qr_checkin(
    payload: QRVerifyRequest,
    request: Request,
    staff_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    token_hash = hash_opaque_token(payload.token.strip())
    record = db.query(QRCheckin).filter(QRCheckin.token_hash == token_hash).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid or unrecognized QR check-in token")

    now = datetime.now(timezone.utc)
    if record.is_used:
        record_audit_event(
            db,
            actor_user_id=staff_user.id,
            actor_role=staff_user.role.value,
            action="qr_checkin.duplicate_attempt",
            resource_type="qr_checkin",
            resource_id=record.id,
            ip_address=get_client_ip(request),
            status="blocked",
        )
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="QR pass already redeemed — duplicate check-in blocked")

    if record.expires_at < now:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="QR check-in token has expired")

    appt = db.query(Appointment).filter(Appointment.id == record.appointment_id).first()
    if not appt or appt.status != AppointmentStatus.CONFIRMED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Appointment is not eligible for check-in")

    record.is_used = True
    record.checked_in_at = now
    record.verified_by_user_id = staff_user.id
    appt.status = AppointmentStatus.CHECKED_IN
    db.commit()

    record_audit_event(
        db,
        actor_user_id=staff_user.id,
        actor_role=staff_user.role.value,
        action="qr_checkin.verified",
        resource_type="appointment",
        resource_id=appt.id,
        ip_address=get_client_ip(request),
    )
    return {
        "message": "Patient checked in successfully",
        "appointment_reference": appt.reference_code,
        "checked_in_at": now.isoformat(),
    }
