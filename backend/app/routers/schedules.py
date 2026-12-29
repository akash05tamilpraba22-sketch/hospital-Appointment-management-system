"""Doctor schedule management and real-time slot availability calculation."""
from datetime import date, datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_doctor
from app.models.models import Appointment, AppointmentStatus, Doctor, DoctorSchedule, User
from app.schemas.schemas import DoctorScheduleCreate, DoctorScheduleOut

router = APIRouter(prefix="/schedules", tags=["Schedules"])


@router.get("/doctor/{doctor_id}", response_model=List[DoctorScheduleOut])
def get_doctor_schedules(doctor_id: str, db: Session = Depends(get_db)):
    return (
        db.query(DoctorSchedule)
        .filter(DoctorSchedule.doctor_id == doctor_id, DoctorSchedule.is_available == True)  # noqa: E712
        .order_by(DoctorSchedule.day_of_week.asc(), DoctorSchedule.start_time.asc())
        .all()
    )


@router.get("/doctor/{doctor_id}/available-slots")
def get_available_slots(
    doctor_id: str,
    target_date: date = Query(...),
    db: Session = Depends(get_db),
):
    weekday = target_date.weekday()
    schedules = (
        db.query(DoctorSchedule)
        .filter(
            DoctorSchedule.doctor_id == doctor_id,
            DoctorSchedule.day_of_week == weekday,
            DoctorSchedule.is_available == True,  # noqa: E712
        )
        .all()
    )
    booked_times = {
        a.appointment_time.strftime("%H:%M")
        for a in db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status.notin_([AppointmentStatus.CANCELLED, AppointmentStatus.REJECTED]),
        )
        .all()
    }
    slots = []
    for sched in schedules:
        cursor = datetime.combine(target_date, sched.start_time)
        limit = datetime.combine(target_date, sched.end_time)
        while cursor + timedelta(minutes=sched.slot_duration_minutes) <= limit:
            label = cursor.strftime("%H:%M")
            slots.append({"time": label, "available": label not in booked_times})
            cursor += timedelta(minutes=sched.slot_duration_minutes)
    return {"doctor_id": doctor_id, "date": target_date.isoformat(), "slots": slots}


@router.post("/me", response_model=DoctorScheduleOut, status_code=status.HTTP_201_CREATED)
def upsert_my_schedule(
    payload: DoctorScheduleCreate,
    current_user: User = Depends(require_doctor),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    sched = DoctorSchedule(doctor_id=doctor.id, **payload.model_dump())
    db.add(sched)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Schedule block already exists for this day/time")
    db.refresh(sched)
    return sched
