"""Medical records with strict ownership checks and safe file upload validation (size, MIME, extension, path confinement)."""
import os
from pathlib import Path
from typing import List
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.audit import record_audit_event
from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_client_ip, require_authenticated, require_doctor
from app.core.security import sanitize_filename
from app.models.models import Appointment, Doctor, MedicalRecord, Patient, User, UserRole
from app.schemas.schemas import MedicalRecordCreate, MedicalRecordOut

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])
settings = get_settings()

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
ALLOWED_CONTENT_TYPES = {"application/pdf", "image/png", "image/jpeg"}


@router.get("", response_model=List[MedicalRecordOut])
def list_medical_records(
    request: Request,
    current_user: User = Depends(require_authenticated),
    db: Session = Depends(get_db),
):
    q = db.query(MedicalRecord)
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        q = q.filter(MedicalRecord.patient_id == (patient.id if patient else "__none__"))
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        q = q.filter(MedicalRecord.doctor_id == (doctor.id if doctor else "__none__"))

    records = q.order_by(MedicalRecord.created_at.desc()).all()
    record_audit_event(
        db,
        actor_user_id=current_user.id,
        actor_role=current_user.role.value,
        action="medical_record.list",
        resource_type="medical_record",
        ip_address=get_client_ip(request),
    )
    return records


@router.post("", response_model=MedicalRecordOut, status_code=status.HTTP_201_CREATED)
def create_medical_record(
    payload: MedicalRecordCreate,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Doctor profile required")

    # Verify the doctor has an assigned appointment relationship with this patient
    has_relationship = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doctor.id, Appointment.patient_id == payload.patient_id)
        .first()
    )
    if not has_relationship:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this patient's records")

    rec = MedicalRecord(
        patient_id=payload.patient_id,
        doctor_id=doctor.id,
        appointment_id=payload.appointment_id,
        record_type=payload.record_type,
        title=payload.title,
        summary=payload.summary,
        diagnosis=payload.diagnosis,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec


@router.post("/{record_id}/upload", response_model=MedicalRecordOut)
async def upload_record_attachment(
    record_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    rec = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not doctor or not rec or rec.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this record")

    orig_name = sanitize_filename(file.filename or "attachment")
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS or file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, PNG, and JPEG attachments are permitted",
        )

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) == 0 or len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB",
        )

    # Basic magic-byte signature validation
    valid_sig = (
        (ext == ".pdf" and content.startswith(b"%PDF-"))
        or (ext == ".png" and content.startswith(b"\x89PNG\r\n\x1a\n"))
        or (ext in (".jpg", ".jpeg") and content.startswith(b"\xff\xd8\xff"))
    )
    if not valid_sig:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File signature does not match declared type")

    base_dir = Path(settings.UPLOAD_DIR).resolve()
    base_dir.mkdir(parents=True, exist_ok=True)
    storage_key = f"{uuid.uuid4().hex}{ext}"
    dest = (base_dir / storage_key).resolve()
    if not str(dest).startswith(str(base_dir) + os.sep):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid upload path")

    dest.write_bytes(content)
    rec.file_storage_key = storage_key
    rec.file_original_name = orig_name
    rec.file_content_type = file.content_type
    db.commit()
    db.refresh(rec)
    return rec
