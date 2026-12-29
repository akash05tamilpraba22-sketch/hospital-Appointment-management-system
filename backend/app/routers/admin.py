"""Administrator-only monitoring, verification, and account management routes."""
from datetime import date, time
from typing import List
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.audit import record_audit_event
from app.core.database import get_db
from app.core.deps import get_client_ip, require_admin
from app.core.security import hash_password, validate_password_policy
from app.models.models import (
    Appointment,
    AppointmentStatus,
    Department,
    Doctor,
    DoctorSchedule,
    LoginAttempt,
    Patient,
    User,
    UserRole,
)
from app.schemas.schemas import (
    AppointmentOut,
    DoctorCreateByAdmin,
    DoctorOut,
    DoctorUpdateByAdmin,
    PatientOut,
    UserPublic,
)

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/stats")
def get_dashboard_stats(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    today = date.today()
    all_depts = db.query(Department).order_by(Department.name.asc()).all()
    all_doctors = db.query(Doctor).options(joinedload(Doctor.user)).all()

    active_doctors_total = sum(1 for d in all_doctors if d.user and d.user.is_active)
    inactive_doctors_total = len(all_doctors) - active_doctors_total

    department_stats = []
    for dept in all_depts:
        dept_docs = [d for d in all_doctors if d.department_id == dept.id]
        dept_active = sum(1 for d in dept_docs if d.user and d.user.is_active)
        department_stats.append(
            {
                "id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "head_name": dept.head_name,
                "is_active": dept.is_active,
                "total_doctors": len(dept_docs),
                "active_doctors": dept_active,
                "inactive_doctors": len(dept_docs) - dept_active,
            }
        )

    return {
        "total_departments": len(all_depts),
        "total_doctors": len(all_doctors),
        "active_doctors": active_doctors_total,
        "inactive_doctors": inactive_doctors_total,
        "total_patients": db.query(Patient).count(),
        "total_appointments": db.query(Appointment).count(),
        "todays_appointments": db.query(Appointment).filter(Appointment.appointment_date == today).count(),
        "pending_appointments": db.query(Appointment).filter(Appointment.status == AppointmentStatus.PENDING).count(),
        "completed_appointments": db.query(Appointment).filter(Appointment.status == AppointmentStatus.COMPLETED).count(),
        "cancelled_appointments": db.query(Appointment).filter(Appointment.status.in_([AppointmentStatus.CANCELLED, AppointmentStatus.REJECTED])).count(),
        "failed_logins_total": db.query(LoginAttempt).filter(LoginAttempt.was_successful == False).count(),  # noqa: E712
        "department_stats": department_stats,
    }


@router.get("/patients", response_model=List[PatientOut])
def list_all_patients(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Patient).options(joinedload(Patient.user)).all()


@router.get("/doctors", response_model=List[DoctorOut])
def list_all_doctors(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Doctor).options(joinedload(Doctor.user), joinedload(Doctor.department)).all()


@router.get("/appointments", response_model=List[AppointmentOut])
def list_all_appointments(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return (
        db.query(Appointment)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )


@router.post("/doctors", response_model=DoctorOut, status_code=status.HTTP_201_CREATED)
def create_doctor(
    payload: DoctorCreateByAdmin,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ok, msg = validate_password_policy(payload.password)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    license_norm = payload.license_number.strip()
    if db.query(Doctor).filter(Doctor.license_number == license_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Medical license number already registered")
    if not db.query(Department).filter(Department.id == payload.department_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")

    user = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.DOCTOR,
        is_active=payload.is_active,
        is_email_verified=True,
    )
    db.add(user)
    db.flush()

    doctor_code = f"DOC-{uuid.uuid4().hex[:8].upper()}"
    doctor = Doctor(
        doctor_code=doctor_code,
        user_id=user.id,
        department_id=payload.department_id,
        license_number=license_norm,
        specialization=payload.specialization.strip(),
        qualification=payload.qualification.strip(),
        experience_years=payload.experience_years,
        consultation_fee=payload.consultation_fee,
        bio=payload.bio,
        is_verified=True,
        accepts_video=payload.accepts_video,
    )
    db.add(doctor)
    db.flush()

    start_t = payload.available_start_time or time(9, 0)
    end_t = payload.available_end_time or time(13, 0)
    if end_t > start_t:
        for day in sorted(set(d for d in payload.available_days if 0 <= d <= 6)):
            db.add(
                DoctorSchedule(
                    doctor_id=doctor.id,
                    day_of_week=day,
                    start_time=start_t,
                    end_time=end_t,
                    slot_duration_minutes=payload.slot_duration_minutes,
                    is_available=True,
                )
            )

    db.commit()
    db.refresh(doctor)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.doctor_created",
        resource_type="doctor",
        resource_id=doctor.id,
        ip_address=get_client_ip(request),
        metadata={"doctor_code": doctor_code},
    )
    return (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.department))
        .filter(Doctor.id == doctor.id)
        .first()
    )


@router.patch("/doctors/{doctor_id}", response_model=DoctorOut)
def update_doctor(
    doctor_id: str,
    payload: DoctorUpdateByAdmin,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.department))
        .filter(Doctor.id == doctor_id)
        .first()
    )
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data and doctor.user:
        doctor.user.full_name = data.pop("full_name")
    if "phone" in data and doctor.user:
        doctor.user.phone = data.pop("phone")
    if "is_active" in data and doctor.user:
        doctor.user.is_active = data.pop("is_active")
    for field, value in data.items():
        setattr(doctor, field, value)
    db.commit()
    db.refresh(doctor)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.doctor_updated",
        resource_type="doctor",
        resource_id=doctor.id,
        ip_address=get_client_ip(request),
    )
    return doctor


@router.patch("/doctors/{doctor_id}/verify", response_model=DoctorOut)
def verify_doctor(
    doctor_id: str,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    doctor.is_verified = True
    db.commit()
    db.refresh(doctor)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.doctor_verified",
        resource_type="doctor",
        resource_id=doctor.id,
        ip_address=get_client_ip(request),
    )
    return (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.department))
        .filter(Doctor.id == doctor.id)
        .first()
    )


@router.patch("/users/{user_id}/status", response_model=UserPublic)
def toggle_user_status(
    user_id: str,
    is_active: bool,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = is_active
    db.commit()
    db.refresh(user)
    record_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role=admin_user.role.value,
        action="admin.user_status_changed",
        resource_type="user",
        resource_id=user.id,
        ip_address=get_client_ip(request),
        metadata={"is_active": is_active},
    )
    return user


@router.get("/security/failed-logins")
def list_failed_logins(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    attempts = (
        db.query(LoginAttempt)
        .filter(LoginAttempt.was_successful == False)  # noqa: E712
        .order_by(LoginAttempt.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": a.id,
            "email": a.email,
            "ip_address": a.ip_address,
            "failure_reason": a.failure_reason,
            "created_at": a.created_at.isoformat(),
        }
        for a in attempts
    ]
