"""Digital prescriptions router — only assigned doctors create, patients view own."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_authenticated, require_doctor
from app.models.models import Appointment, Doctor, Patient, Prescription, User, UserRole
from app.schemas.schemas import PrescriptionCreate, PrescriptionOut

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])


@router.get("", response_model=List[PrescriptionOut])
def list_prescriptions(current_user: User = Depends(require_authenticated), db: Session = Depends(get_db)):
    q = db.query(Prescription)
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        q = q.filter(Prescription.patient_id == (patient.id if patient else "__none__"))
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        q = q.filter(Prescription.doctor_id == (doctor.id if doctor else "__none__"))
    return q.order_by(Prescription.created_at.desc()).all()


@router.post("", response_model=PrescriptionOut, status_code=status.HTTP_201_CREATED)
def create_prescription(
    payload: PrescriptionCreate,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    appt = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
    if not doctor or not appt or appt.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to prescribe for this appointment")

    if db.query(Prescription).filter(Prescription.appointment_id == appt.id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Prescription already exists for this appointment")

    rx = Prescription(
        appointment_id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=doctor.id,
        diagnosis=payload.diagnosis,
        medications_json=[m.model_dump() for m in payload.medications],
        instructions=payload.instructions,
        follow_up_notes=payload.follow_up_notes,
        valid_until=payload.valid_until,
    )
    db.add(rx)
    db.commit()
    db.refresh(rx)
    return rx
