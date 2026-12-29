"""Doctor discovery and authenticated doctor profile management."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import require_doctor
from app.models.models import Doctor, User
from app.schemas.schemas import DoctorOut, DoctorProfileUpdate

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.get("", response_model=List[DoctorOut])
def list_doctors(
    department_id: Optional[str] = Query(default=None),
    specialization: Optional[str] = Query(default=None, max_length=120),
    search: Optional[str] = Query(default=None, max_length=120),
    verified_only: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    q = db.query(Doctor).options(joinedload(Doctor.user), joinedload(Doctor.department))
    if verified_only:
        q = q.filter(Doctor.is_verified == True)  # noqa: E712
    if department_id:
        q = q.filter(Doctor.department_id == department_id)
    if specialization:
        q = q.filter(Doctor.specialization.ilike(f"%{specialization.strip()}%"))
    if search:
        term = f"%{search.strip()}%"
        q = q.join(Doctor.user).filter(
            (User.full_name.ilike(term)) | (Doctor.specialization.ilike(term))
        )
    return q.all()


@router.get("/me", response_model=DoctorOut)
def get_my_doctor_profile(current_user: User = Depends(require_doctor), db: Session = Depends(get_db)):
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.department))
        .filter(Doctor.user_id == current_user.id)
        .first()
    )
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    return doctor


@router.patch("/me", response_model=DoctorOut)
def update_my_doctor_profile(
    payload: DoctorProfileUpdate,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(doctor, field, value)
    db.commit()
    db.refresh(doctor)
    return doctor


@router.get("/{doctor_id}", response_model=DoctorOut)
def get_doctor(doctor_id: str, db: Session = Depends(get_db)):
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.department))
        .filter(Doctor.id == doctor_id)
        .first()
    )
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    return doctor
