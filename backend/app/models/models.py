"""Normalized PostgreSQL database schema for MediCare Secure (16 tables)."""
from datetime import datetime, timezone
import enum
import uuid

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class UserRole(str, enum.Enum):
    PATIENT = "patient"
    DOCTOR = "doctor"
    ADMIN = "admin"


class AppointmentStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CHECKED_IN = "checked_in"
    COMPLETED = "completed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class QueueStatus(str, enum.Enum):
    WAITING = "waiting"
    CALLED = "called"
    IN_CONSULTATION = "in_consultation"
    COMPLETED = "completed"
    SKIPPED = "skipped"


class ConsultationType(str, enum.Enum):
    IN_PERSON = "in_person"
    VIDEO = "video"


class OTPPurpose(str, enum.Enum):
    EMAIL_VERIFY = "email_verify"
    PASSWORD_RESET = "password_reset"
    MFA_LOGIN = "mfa_login"


class TimestampMixin:
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


# 1. users
class User(Base, TimestampMixin):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=new_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(150), nullable=False)
    phone = Column(String(30), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(
        Enum(UserRole, name="user_role_enum", values_callable=lambda cls: [e.value for e in cls]),
        nullable=False,
        index=True,
    )
    is_active = Column(Boolean, default=True, nullable=False)
    is_email_verified = Column(Boolean, default=False, nullable=False)
    mfa_enabled = Column(Boolean, default=False, nullable=False)
    mfa_secret = Column(String(128), nullable=True)
    failed_login_count = Column(Integer, default=0, nullable=False)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    last_login_at = Column(DateTime(timezone=True), nullable=True)

    patient_profile = relationship("Patient", back_populates="user", uselist=False, cascade="all, delete-orphan")
    doctor_profile = relationship("Doctor", back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


# 2. departments
class Department(Base, TimestampMixin):
    __tablename__ = "departments"

    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(120), unique=True, nullable=False, index=True)
    code = Column(String(16), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    floor_location = Column(String(80), nullable=True)
    head_name = Column(String(120), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    doctors = relationship("Doctor", back_populates="department")


# 3. patients
class Patient(Base, TimestampMixin):
    __tablename__ = "patients"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    medical_record_number = Column(String(40), unique=True, nullable=False, index=True)
    age = Column(Integer, nullable=True)
    date_of_birth = Column(Date, nullable=True)
    blood_group = Column(String(8), nullable=True)
    gender = Column(String(24), nullable=True)
    reason_for_visit = Column(Text, nullable=True)
    address = Column(Text, nullable=True)
    emergency_contact_name = Column(String(120), nullable=True)
    emergency_contact_phone = Column(String(30), nullable=True)
    allergies = Column(Text, nullable=True)

    user = relationship("User", back_populates="patient_profile")
    appointments = relationship("Appointment", back_populates="patient")
    medical_records = relationship("MedicalRecord", back_populates="patient")
    prescriptions = relationship("Prescription", back_populates="patient")


# 4. doctors
class Doctor(Base, TimestampMixin):
    __tablename__ = "doctors"

    id = Column(String(36), primary_key=True, default=new_uuid)
    doctor_code = Column(String(40), unique=True, nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    license_number = Column(String(64), unique=True, nullable=False)
    specialization = Column(String(120), nullable=False, index=True)
    qualification = Column(String(200), nullable=False)
    experience_years = Column(Integer, default=0, nullable=False)
    consultation_fee = Column(Integer, default=120, nullable=False)
    bio = Column(Text, nullable=True)
    is_verified = Column(Boolean, default=False, nullable=False, index=True)
    accepts_video = Column(Boolean, default=True, nullable=False)

    user = relationship("User", back_populates="doctor_profile")
    department = relationship("Department", back_populates="doctors")
    schedules = relationship("DoctorSchedule", back_populates="doctor", cascade="all, delete-orphan")
    appointments = relationship("Appointment", back_populates="doctor")
    prescriptions = relationship("Prescription", back_populates="doctor")


# 5. doctor_schedules
class DoctorSchedule(Base, TimestampMixin):
    __tablename__ = "doctor_schedules"
    __table_args__ = (
        UniqueConstraint("doctor_id", "day_of_week", "start_time", name="uq_doctor_day_start"),
    )

    id = Column(String(36), primary_key=True, default=new_uuid)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    day_of_week = Column(Integer, nullable=False)  # 0=Monday .. 6=Sunday
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    slot_duration_minutes = Column(Integer, default=30, nullable=False)
    max_patients = Column(Integer, default=12, nullable=False)
    is_available = Column(Boolean, default=True, nullable=False)

    doctor = relationship("Doctor", back_populates="schedules")


# 6. appointments
class Appointment(Base, TimestampMixin):
    __tablename__ = "appointments"
    __table_args__ = (
        UniqueConstraint("doctor_id", "appointment_date", "appointment_time", name="uq_doctor_slot_booking"),
        Index("ix_appointments_patient_date", "patient_id", "appointment_date"),
        Index("ix_appointments_doctor_date", "doctor_id", "appointment_date"),
    )

    id = Column(String(36), primary_key=True, default=new_uuid)
    reference_code = Column(String(32), unique=True, nullable=False, index=True)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False)
    appointment_date = Column(Date, nullable=False)
    appointment_time = Column(Time, nullable=False)
    consultation_type = Column(
        Enum(ConsultationType, name="consultation_type_enum", values_callable=lambda cls: [e.value for e in cls]),
        default=ConsultationType.IN_PERSON,
        nullable=False,
    )
    status = Column(
        Enum(AppointmentStatus, name="appointment_status_enum", values_callable=lambda cls: [e.value for e in cls]),
        default=AppointmentStatus.PENDING,
        nullable=False,
        index=True,
    )
    reason = Column(Text, nullable=True)
    consultation_notes = Column(Text, nullable=True)
    follow_up_date = Column(Date, nullable=True)
    cancellation_reason = Column(Text, nullable=True)

    patient = relationship("Patient", back_populates="appointments")
    doctor = relationship("Doctor", back_populates="appointments")
    qr_checkin = relationship("QRCheckin", back_populates="appointment", uselist=False, cascade="all, delete-orphan")
    queue_token = relationship("QueueToken", back_populates="appointment", uselist=False, cascade="all, delete-orphan")
    video_consultation = relationship("VideoConsultation", back_populates="appointment", uselist=False, cascade="all, delete-orphan")
    prescription = relationship("Prescription", back_populates="appointment", uselist=False)


# 7. medical_records
class MedicalRecord(Base, TimestampMixin):
    __tablename__ = "medical_records"

    id = Column(String(36), primary_key=True, default=new_uuid)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True)
    appointment_id = Column(String(36), ForeignKey("appointments.id", ondelete="SET NULL"), nullable=True)
    record_type = Column(String(60), nullable=False)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=False)
    diagnosis = Column(String(255), nullable=True)
    file_storage_key = Column(String(255), nullable=True)
    file_original_name = Column(String(255), nullable=True)
    file_content_type = Column(String(100), nullable=True)

    patient = relationship("Patient", back_populates="medical_records")


# 8. prescriptions
class Prescription(Base, TimestampMixin):
    __tablename__ = "prescriptions"

    id = Column(String(36), primary_key=True, default=new_uuid)
    appointment_id = Column(String(36), ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    diagnosis = Column(String(255), nullable=False)
    medications_json = Column(JSON, nullable=False, default=list)
    instructions = Column(Text, nullable=True)
    follow_up_notes = Column(Text, nullable=True)
    valid_until = Column(Date, nullable=True)

    appointment = relationship("Appointment", back_populates="prescription")
    patient = relationship("Patient", back_populates="prescriptions")
    doctor = relationship("Doctor", back_populates="prescriptions")


# 9. notifications
class Notification(Base, TimestampMixin):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(48), nullable=False, default="appointment")
    delivery_channel = Column(String(24), nullable=False, default="in_app")  # in_app | email_queued | email_sent
    is_read = Column(Boolean, default=False, nullable=False, index=True)

    user = relationship("User", back_populates="notifications")


# 10. otp_verifications (never stores plaintext OTPs)
class OTPVerification(Base, TimestampMixin):
    __tablename__ = "otp_verifications"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose = Column(
        Enum(OTPPurpose, name="otp_purpose_enum", values_callable=lambda cls: [e.value for e in cls]),
        nullable=False,
    )
    otp_hash = Column(String(64), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    attempts = Column(Integer, default=0, nullable=False)
    is_used = Column(Boolean, default=False, nullable=False)


# 11. video_consultations
class VideoConsultation(Base, TimestampMixin):
    __tablename__ = "video_consultations"

    id = Column(String(36), primary_key=True, default=new_uuid)
    appointment_id = Column(String(36), ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    room_token_hash = Column(String(64), unique=True, nullable=False, index=True)
    room_reference = Column(String(64), unique=True, nullable=False)  # Unpredictable CSPRNG ID
    expires_at = Column(DateTime(timezone=True), nullable=False)
    started_at = Column(DateTime(timezone=True), nullable=True)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    recording_enabled = Column(Boolean, default=False, nullable=False)

    appointment = relationship("Appointment", back_populates="video_consultation")


# 12. qr_checkins (never stores PHI in QR token; hash stored in DB)
class QRCheckin(Base, TimestampMixin):
    __tablename__ = "qr_checkins"

    id = Column(String(36), primary_key=True, default=new_uuid)
    appointment_id = Column(String(36), ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    is_used = Column(Boolean, default=False, nullable=False, index=True)
    checked_in_at = Column(DateTime(timezone=True), nullable=True)
    verified_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    appointment = relationship("Appointment", back_populates="qr_checkin")


# 13. queue_tokens
class QueueToken(Base, TimestampMixin):
    __tablename__ = "queue_tokens"
    __table_args__ = (
        UniqueConstraint("department_id", "queue_date", "token_number", name="uq_dept_date_token"),
        Index("ix_queue_doctor_date", "doctor_id", "queue_date"),
    )

    id = Column(String(36), primary_key=True, default=new_uuid)
    appointment_id = Column(String(36), ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False)
    queue_date = Column(Date, nullable=False)
    token_code = Column(String(20), nullable=False)  # e.g., CAR-004
    token_number = Column(Integer, nullable=False)
    status = Column(
        Enum(QueueStatus, name="queue_status_enum", values_callable=lambda cls: [e.value for e in cls]),
        default=QueueStatus.WAITING,
        nullable=False,
        index=True,
    )
    called_at = Column(DateTime(timezone=True), nullable=True)

    appointment = relationship("Appointment", back_populates="queue_token")


# 14. audit_logs
class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=new_uuid)
    actor_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_role = Column(String(24), nullable=True)
    action = Column(String(120), nullable=False, index=True)
    resource_type = Column(String(80), nullable=False)
    resource_id = Column(String(80), nullable=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(String(255), nullable=True)
    status = Column(String(24), nullable=False, default="success")
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


# 15. login_attempts
class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    id = Column(String(36), primary_key=True, default=new_uuid)
    email = Column(String(255), nullable=False, index=True)
    ip_address = Column(String(64), nullable=True, index=True)
    was_successful = Column(Boolean, default=False, nullable=False, index=True)
    failure_reason = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


# 16. revoked_tokens
class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(String(36), primary_key=True, default=new_uuid)
    jti = Column(String(64), unique=True, nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_type = Column(String(16), nullable=False)  # access | refresh
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
