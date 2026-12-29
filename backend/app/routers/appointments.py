"""Appointments lifecycle with ownership verification, duplicate-booking protection, and audit logs."""
from datetime import date
from typing import List
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_audit_event
from app.core.database import get_db
from app.core.deps import get_client_ip, require_authenticated, require_doctor, require_patient
from app.models.models import (
    Appointment,
    AppointmentStatus,
    Department,
    Doctor,
    Patient,
    QueueToken,
    User,
    UserRole,
)
from app.schemas.schemas import (
    AppointmentCancel,
    AppointmentCreate,
    AppointmentDoctorAction,
    AppointmentOut,
    AppointmentReschedule,
)
from app.services.email_service import create_notification

router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _verify_appointment_access(appt: Appointment, current_user: User, db: Session) -> None:
    if current_user.role == UserRole.ADMIN:
        return
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if patient and appt.patient_id == patient.id:
            return
    if current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if doctor and appt.doctor_id == doctor.id:
            return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this appointment")


@router.get("", response_model=List[AppointmentOut])
def list_my_appointments(current_user: User = Depends(require_authenticated), db: Session = Depends(get_db)):
    q = db.query(Appointment)
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        q = q.filter(Appointment.patient_id == (patient.id if patient else "__none__"))
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        q = q.filter(Appointment.doctor_id == (doctor.id if doctor else "__none__"))
    return q.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc()).all()


@router.post("", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreate,
    request: Request,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_db),
):
    if payload.appointment_date < date.today():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot book an appointment in the past")

    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id, Doctor.is_verified == True).first()  # noqa: E712
    if not patient or not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verified doctor or patient profile not found")

    existing = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == payload.appointment_date,
            Appointment.appointment_time == payload.appointment_time,
            Appointment.status.notin_([AppointmentStatus.CANCELLED, AppointmentStatus.REJECTED]),
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Selected time slot is already booked")

    appt = Appointment(
        reference_code=f"APT-{uuid.uuid4().hex[:8].upper()}",
        patient_id=patient.id,
        doctor_id=doctor.id,
        department_id=doctor.department_id,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time,
        consultation_type=payload.consultation_type,
        status=AppointmentStatus.PENDING,
        reason=payload.reason,
    )
    db.add(appt)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Duplicate appointment slot conflict")
    db.refresh(appt)

    create_notification(
        db,
        user_id=current_user.id,
        recipient_email=current_user.email,
        title="Appointment Request Submitted",
        message=f"Appointment {appt.reference_code} for {appt.appointment_date} at {appt.appointment_time.strftime('%H:%M')} is pending confirmation.",
        send_email=True,
    )
    record_audit_event(
        db,
        actor_user_id=current_user.id,
        actor_role=current_user.role.value,
        action="appointment.created",
        resource_type="appointment",
        resource_id=appt.id,
        ip_address=get_client_ip(request),
    )
    return appt


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: str,
    current_user: User = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)
    return appt


@router.patch("/{appointment_id}/reschedule", response_model=AppointmentOut)
def reschedule_appointment(
    appointment_id: str,
    payload: AppointmentReschedule,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)
    if appt.status in (AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Appointment cannot be rescheduled")

    appt.appointment_date = payload.appointment_date
    appt.appointment_time = payload.appointment_time
    appt.status = AppointmentStatus.PENDING
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Requested slot is already booked")
    db.refresh(appt)
    return appt


@router.patch("/{appointment_id}/cancel", response_model=AppointmentOut)
def cancel_appointment(
    appointment_id: str,
    payload: AppointmentCancel,
    current_user: User = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)
    appt.status = AppointmentStatus.CANCELLED
    appt.cancellation_reason = payload.reason
    db.commit()
    db.refresh(appt)
    return appt


@router.patch("/{appointment_id}/accept", response_model=AppointmentOut)
def accept_appointment(
    appointment_id: str,
    request: Request,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)

    appt.status = AppointmentStatus.CONFIRMED

    # Assign unique queue token if not yet issued
    existing_token = db.query(QueueToken).filter(QueueToken.appointment_id == appt.id).first()
    if not existing_token:
        dept = db.query(Department).filter(Department.id == appt.department_id).first()
        count_today = (
            db.query(QueueToken)
            .filter(
                QueueToken.department_id == appt.department_id,
                QueueToken.queue_date == appt.appointment_date,
            )
            .count()
        )
        next_num = count_today + 1
        prefix = dept.code if dept else "GEN"
        db.add(
            QueueToken(
                appointment_id=appt.id,
                department_id=appt.department_id,
                doctor_id=appt.doctor_id,
                queue_date=appt.appointment_date,
                token_code=f"{prefix}-{next_num:03d}",
                token_number=next_num,
            )
        )

    db.commit()
    db.refresh(appt)
    record_audit_event(
        db,
        actor_user_id=current_user.id,
        actor_role=current_user.role.value,
        action="appointment.accepted",
        resource_type="appointment",
        resource_id=appt.id,
        ip_address=get_client_ip(request),
    )
    return appt


@router.patch("/{appointment_id}/reject", response_model=AppointmentOut)
def reject_appointment(
    appointment_id: str,
    payload: AppointmentDoctorAction,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)
    appt.status = AppointmentStatus.REJECTED
    appt.cancellation_reason = payload.rejection_reason
    db.commit()
    db.refresh(appt)
    return appt


@router.patch("/{appointment_id}/complete", response_model=AppointmentOut)
def complete_appointment(
    appointment_id: str,
    payload: AppointmentDoctorAction,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    _verify_appointment_access(appt, current_user, db)
    appt.status = AppointmentStatus.COMPLETED
    appt.consultation_notes = payload.consultation_notes
    appt.follow_up_date = payload.follow_up_date
    db.commit()
    db.refresh(appt)
    return appt
