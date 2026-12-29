"""Development-only synthetic demo data & initial administrator bootstrap.

Safeguards:
- Demo seeding refuses to run unless ENVIRONMENT=development, ALLOW_DEMO_SEED=true,
  and DEMO_SEED_PASSWORD meets password policy.
- Initial administrator bootstrap reads INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD
  strictly from environment variables. Zero hardcoded credentials exist in source.
"""
from datetime import date, time, timedelta
import os
import sys

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password, validate_password_policy
from app.models.models import (
    Appointment,
    AppointmentStatus,
    ConsultationType,
    Department,
    Doctor,
    DoctorSchedule,
    Patient,
    QueueToken,
    User,
    UserRole,
)

TWELVE_DEPARTMENTS = [
    ("Cardiology", "CAR", "Heart rhythm, vascular care, and preventive diagnostics.", "Chennai — Anna Nagar, Floor 3", "Dr. Sarah Adams"),
    ("Neurology", "NEU", "Comprehensive brain, spine, and neuromuscular disorders.", "Chennai — Anna Nagar, Floor 2", "Dr. Andrew Finch"),
    ("Orthopedics", "ORT", "Joint reconstruction, sports injuries, and spine rehabilitation.", "Madurai — KK Nagar, Floor 2", "Dr. Karthikeyan Sundaram"),
    ("Pediatrics", "PED", "Primary and specialist healthcare from infancy through adolescence.", "Coimbatore — RS Puram, Floor 1", "Dr. Priya Sharma"),
    ("Dermatology", "DER", "Medical dermatology, skin screenings, and chronic condition care.", "Coimbatore — RS Puram, Floor 3", "Dr. Kavitha Ramanathan"),
    ("General Medicine", "GEN", "Preventive adult health, diabetes care, and continuity care.", "Chennai — Anna Nagar, Floor 1", "Dr. Senthil Nathan"),
    ("Gynecology", "GYN", "Women's health, maternal wellness, and preventive screenings.", "Chennai — Anna Nagar, Floor 4", None),
    ("ENT", "ENT", "Ear, nose, throat, sinus, and hearing consultations.", "Madurai — KK Nagar, Floor 1", None),
    ("Ophthalmology", "OPH", "Vision testing, cataract evaluation, and retinal screening.", "Coimbatore — RS Puram, Floor 2", None),
    ("Dentistry", "DEN", "Restorative dental care, orthodontics, and oral hygiene.", "Chennai — Anna Nagar, Ground Wing", None),
    ("Urology", "URO", "Kidney health, urinary tract diagnostics, and minimally invasive care.", "Madurai — KK Nagar, Floor 3", None),
    ("Emergency Medicine", "EMG", "24/7 acute stabilization, trauma triage, and urgent care.", "Chennai — Anna Nagar, Ground Emergency", None),
]


def bootstrap_initial_admin() -> None:
    """Create the initial admin account from environment variables if none exists."""
    settings = get_settings()
    if not settings.INITIAL_ADMIN_EMAIL or not settings.INITIAL_ADMIN_PASSWORD:
        print("Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD to bootstrap admin.")
        return
    ok, msg = validate_password_policy(settings.INITIAL_ADMIN_PASSWORD)
    if not ok:
        print(f"INITIAL_ADMIN_PASSWORD too weak: {msg}")
        sys.exit(1)

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Department).count() == 0:
            for name, code, desc, loc, head in TWELVE_DEPARTMENTS:
                db.add(Department(name=name, code=code, description=desc, floor_location=loc, head_name=head, is_active=True))
            db.commit()
            print("Created 12 core hospital departments.")

        email_norm = settings.INITIAL_ADMIN_EMAIL.lower().strip()
        if db.query(User).filter(User.email == email_norm).first():
            print("Initial admin already exists; skipping.")
            return
        db.add(
            User(
                email=email_norm,
                full_name=settings.INITIAL_ADMIN_NAME.strip(),
                password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
                role=UserRole.ADMIN,
                is_active=True,
                is_email_verified=True,
            )
        )
        db.commit()
        print("Initial administrator account created from environment variables.")
    finally:
        db.close()


def run_seed() -> None:
    settings = get_settings()
    if settings.ENVIRONMENT == "production" or os.getenv("ALLOW_DEMO_SEED", "false").lower() != "true":
        print("Refusing to seed demo data. Set ENVIRONMENT=development and ALLOW_DEMO_SEED=true.")
        sys.exit(1)

    seed_password = os.getenv("DEMO_SEED_PASSWORD", "")
    ok, msg = validate_password_policy(seed_password)
    if not ok:
        print(f"DEMO_SEED_PASSWORD missing or too weak: {msg}")
        sys.exit(1)

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Department).count() > 0:
            print("Database already contains departments; skipping seed.")
            return

        depts = {}
        for name, code, desc, loc, head in TWELVE_DEPARTMENTS:
            d = Department(name=name, code=code, description=desc, floor_location=loc, head_name=head, is_active=True)
            db.add(d)
            db.flush()
            depts[code] = d

        pw_hash = hash_password(seed_password)

        admin_email = (settings.INITIAL_ADMIN_EMAIL or "admin@medicaresecure.demo").lower().strip()
        admin_user = User(
            email=admin_email,
            full_name=settings.INITIAL_ADMIN_NAME or "Priyadharshini Murugan",
            phone="+91 44 2628 4100",
            password_hash=pw_hash,
            role=UserRole.ADMIN,
            is_active=True,
            is_email_verified=True,
        )
        db.add(admin_user)

        doctors_data = [
            ("DOC-TN1001", "sarah.adams@medicaresecure.demo", "Dr. Sarah Adams", "+91 44 2628 4101", "CAR", "TNMC-CAR-4021", "Interventional Cardiology", "MD, DM (Cardiology)", 14, 650),
            ("DOC-TN1002", "andrew.finch@medicaresecure.demo", "Dr. Andrew Finch", "+91 44 2628 4102", "NEU", "TNMC-NEU-3188", "Clinical Neurology", "MD, DM (Neurology)", 17, 750),
            ("DOC-TN1003", "priya.sharma@medicaresecure.demo", "Dr. Priya Sharma", "+91 422 254 1103", "PED", "TNMC-PED-5512", "Developmental Pediatrics", "MD (Pediatrics), FIAP", 11, 500),
            ("DOC-TN1004", "karthikeyan.s@medicaresecure.demo", "Dr. Karthikeyan Sundaram", "+91 452 258 3104", "ORT", "TNMC-ORT-2904", "Sports Orthopedics", "MS (Ortho), DNB", 13, 600),
            ("DOC-TN1005", "kavitha.r@medicaresecure.demo", "Dr. Kavitha Ramanathan", "+91 422 254 1105", "DER", "TNMC-DER-6120", "Medical Dermatology", "MD (DVL)", 9, 550),
            ("DOC-TN1006", "senthil.n@medicaresecure.demo", "Dr. Senthil Nathan", "+91 44 2628 4106", "GEN", "TNMC-GEN-1749", "Preventive General Medicine", "MD (General Medicine)", 16, 450),
        ]
        created_doctors = []
        for doc_code, email, name, phone, dept_code, lic, spec, qual, yrs, fee in doctors_data:
            u = User(
                email=email,
                full_name=name,
                phone=phone,
                password_hash=pw_hash,
                role=UserRole.DOCTOR,
                is_active=True,
                is_email_verified=True,
            )
            db.add(u)
            db.flush()
            doc = Doctor(
                doctor_code=doc_code,
                user_id=u.id,
                department_id=depts[dept_code].id,
                license_number=lic,
                specialization=spec,
                qualification=qual,
                experience_years=yrs,
                consultation_fee=fee,
                bio=f"Synthetic Tamil Nadu demonstration specialist profile in {spec}.",
                is_verified=True,
                accepts_video=dept_code != "ORT",
            )
            db.add(doc)
            db.flush()
            for day in range(0, 5):
                db.add(
                    DoctorSchedule(
                        doctor_id=doc.id,
                        day_of_week=day,
                        start_time=time(9, 0),
                        end_time=time(13, 0),
                        slot_duration_minutes=30,
                    )
                )
            created_doctors.append(doc)

        patient_user = User(
            email="patient@medicaresecure.demo",
            full_name="Anitha Rajendran",
            phone="+91 98401 55211",
            password_hash=pw_hash,
            role=UserRole.PATIENT,
            is_active=True,
            is_email_verified=True,
        )
        db.add(patient_user)
        db.flush()
        patient = Patient(
            user_id=patient_user.id,
            medical_record_number="PAT-TN1001",
            age=28,
            date_of_birth=date(1998, 5, 14),
            blood_group="O+",
            gender="Female",
            reason_for_visit="Preventive cardiology follow-up",
            address="24 Second Avenue, Anna Nagar East, Chennai, Tamil Nadu 600102",
            allergies="Penicillin (mild rash)",
        )
        db.add(patient)
        db.flush()

        tomorrow = date.today() + timedelta(days=1)
        appt = Appointment(
            reference_code="APT-DEMO1001",
            patient_id=patient.id,
            doctor_id=created_doctors[0].id,
            department_id=created_doctors[0].department_id,
            appointment_date=tomorrow,
            appointment_time=time(10, 0),
            consultation_type=ConsultationType.VIDEO,
            status=AppointmentStatus.CONFIRMED,
            reason="Annual preventive cardiology follow-up (synthetic demo record).",
        )
        db.add(appt)
        db.flush()
        db.add(
            QueueToken(
                appointment_id=appt.id,
                department_id=appt.department_id,
                doctor_id=appt.doctor_id,
                queue_date=tomorrow,
                token_code="CAR-001",
                token_number=1,
            )
        )
        db.commit()
        print("All 12 departments and synthetic demo dataset initialized using DEMO_SEED_PASSWORD.")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--bootstrap-admin":
        bootstrap_initial_admin()
    else:
        run_seed()
