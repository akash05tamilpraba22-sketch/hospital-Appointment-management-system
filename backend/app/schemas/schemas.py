"""Pydantic v2 request and response validation schemas."""
from datetime import date, datetime, time
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.models import AppointmentStatus, ConsultationType, QueueStatus, UserRole


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Auth ---
class RegisterPatientRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    password: str = Field(..., min_length=10, max_length=128)
    age: Optional[int] = Field(default=None, ge=0, le=130)
    reason_for_visit: Optional[str] = Field(default=None, max_length=800)
    date_of_birth: Optional[date] = None
    blood_group: Optional[str] = Field(default=None, max_length=8)
    gender: Optional[str] = Field(default=None, max_length=24)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    mfa_code: Optional[str] = Field(default=None, max_length=8)
    expected_role: Optional[UserRole] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: "UserPublic"
    mfa_required: bool = False


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16)


class OTPVerifyRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    email: EmailStr
    otp_code: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(..., min_length=10, max_length=128)


class MFAEnableConfirm(BaseModel):
    code: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class UserPublic(ORMModel):
    id: str
    email: EmailStr
    full_name: str
    phone: Optional[str]
    role: UserRole
    is_active: bool
    is_email_verified: bool
    mfa_enabled: bool
    created_at: datetime


class RegisterPatientResponse(UserPublic):
    patient_id: str
    medical_record_number: str


# --- Departments ---
class DepartmentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=16, pattern=r"^[A-Z0-9_-]+$")
    description: Optional[str] = Field(default=None, max_length=800)
    floor_location: Optional[str] = Field(default=None, max_length=80)
    head_name: Optional[str] = Field(default=None, max_length=120)


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=800)
    floor_location: Optional[str] = Field(default=None, max_length=80)
    head_name: Optional[str] = Field(default=None, max_length=120)
    is_active: Optional[bool] = None


class DepartmentOut(ORMModel):
    id: str
    name: str
    code: str
    description: Optional[str]
    floor_location: Optional[str]
    head_name: Optional[str] = None
    doctor_count: int = 0
    is_active: bool


# --- Doctors & Schedules ---
class DoctorScheduleCreate(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: time
    end_time: time
    slot_duration_minutes: int = Field(default=30, ge=10, le=120)
    max_patients: int = Field(default=12, ge=1, le=50)
    is_available: bool = True

    @field_validator("end_time")
    @classmethod
    def validate_times(cls, v: time, info: Any) -> time:
        start = info.data.get("start_time")
        if start and v <= start:
            raise ValueError("end_time must be after start_time")
        return v


class DoctorScheduleOut(ORMModel):
    id: str
    doctor_id: str
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_minutes: int
    max_patients: int
    is_available: bool


class DoctorCreateByAdmin(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    password: str = Field(..., min_length=10, max_length=128)
    department_id: str
    license_number: str = Field(..., min_length=4, max_length=64)
    specialization: str = Field(..., min_length=2, max_length=120)
    qualification: str = Field(..., min_length=2, max_length=200)
    experience_years: int = Field(default=0, ge=0, le=70)
    consultation_fee: int = Field(default=500, ge=0, le=10000)
    bio: Optional[str] = Field(default=None, max_length=1200)
    accepts_video: bool = True
    is_active: bool = True
    available_days: List[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4])
    available_start_time: Optional[time] = None
    available_end_time: Optional[time] = None
    slot_duration_minutes: int = Field(default=30, ge=10, le=120)


class DoctorUpdateByAdmin(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=30)
    department_id: Optional[str] = None
    specialization: Optional[str] = Field(default=None, max_length=120)
    qualification: Optional[str] = Field(default=None, max_length=200)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    consultation_fee: Optional[int] = Field(default=None, ge=0, le=10000)
    bio: Optional[str] = Field(default=None, max_length=1200)
    accepts_video: Optional[bool] = None
    is_verified: Optional[bool] = None
    is_active: Optional[bool] = None


class DoctorProfileUpdate(BaseModel):
    specialization: Optional[str] = Field(default=None, max_length=120)
    qualification: Optional[str] = Field(default=None, max_length=200)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    consultation_fee: Optional[int] = Field(default=None, ge=0, le=5000)
    bio: Optional[str] = Field(default=None, max_length=1200)
    accepts_video: Optional[bool] = None


class DoctorOut(ORMModel):
    id: str
    doctor_code: Optional[str] = None
    user_id: str
    department_id: str
    license_number: str
    specialization: str
    qualification: str
    experience_years: int
    consultation_fee: int
    bio: Optional[str]
    is_verified: bool
    accepts_video: bool
    user: UserPublic
    department: DepartmentOut


# --- Patients ---
class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=30)
    date_of_birth: Optional[date] = None
    blood_group: Optional[str] = Field(default=None, max_length=8)
    gender: Optional[str] = Field(default=None, max_length=24)
    address: Optional[str] = Field(default=None, max_length=400)
    emergency_contact_name: Optional[str] = Field(default=None, max_length=120)
    emergency_contact_phone: Optional[str] = Field(default=None, max_length=30)
    allergies: Optional[str] = Field(default=None, max_length=600)


class PatientOut(ORMModel):
    id: str
    user_id: str
    medical_record_number: str
    age: Optional[int] = None
    date_of_birth: Optional[date]
    blood_group: Optional[str]
    gender: Optional[str]
    reason_for_visit: Optional[str] = None
    address: Optional[str]
    emergency_contact_name: Optional[str]
    emergency_contact_phone: Optional[str]
    allergies: Optional[str]
    user: UserPublic


# --- Appointments ---
class AppointmentCreate(BaseModel):
    doctor_id: str
    appointment_date: date
    appointment_time: time
    consultation_type: ConsultationType = ConsultationType.IN_PERSON
    reason: Optional[str] = Field(default=None, max_length=800)


class AppointmentReschedule(BaseModel):
    appointment_date: date
    appointment_time: time


class AppointmentCancel(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=500)


class AppointmentDoctorAction(BaseModel):
    consultation_notes: Optional[str] = Field(default=None, max_length=2000)
    follow_up_date: Optional[date] = None
    rejection_reason: Optional[str] = Field(default=None, max_length=500)


class AppointmentOut(ORMModel):
    id: str
    reference_code: str
    patient_id: str
    doctor_id: str
    department_id: str
    appointment_date: date
    appointment_time: time
    consultation_type: ConsultationType
    status: AppointmentStatus
    reason: Optional[str]
    consultation_notes: Optional[str]
    follow_up_date: Optional[date]
    cancellation_reason: Optional[str]
    created_at: datetime


# --- Prescriptions ---
class MedicationItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    dosage: str = Field(..., min_length=1, max_length=80)
    frequency: str = Field(..., min_length=1, max_length=80)
    duration: str = Field(..., min_length=1, max_length=60)


class PrescriptionCreate(BaseModel):
    appointment_id: str
    diagnosis: str = Field(..., min_length=2, max_length=255)
    medications: List[MedicationItem] = Field(..., min_length=1, max_length=20)
    instructions: Optional[str] = Field(default=None, max_length=1500)
    follow_up_notes: Optional[str] = Field(default=None, max_length=800)
    valid_until: Optional[date] = None


class PrescriptionOut(ORMModel):
    id: str
    appointment_id: str
    patient_id: str
    doctor_id: str
    diagnosis: str
    medications_json: List[Dict[str, Any]]
    instructions: Optional[str]
    follow_up_notes: Optional[str]
    valid_until: Optional[date]
    created_at: datetime


# --- Medical Records ---
class MedicalRecordCreate(BaseModel):
    patient_id: str
    appointment_id: Optional[str] = None
    record_type: str = Field(..., min_length=2, max_length=60)
    title: str = Field(..., min_length=2, max_length=200)
    summary: str = Field(..., min_length=2, max_length=3000)
    diagnosis: Optional[str] = Field(default=None, max_length=255)


class MedicalRecordOut(ORMModel):
    id: str
    patient_id: str
    doctor_id: Optional[str]
    appointment_id: Optional[str]
    record_type: str
    title: str
    summary: str
    diagnosis: Optional[str]
    file_original_name: Optional[str]
    file_content_type: Optional[str]
    created_at: datetime


# --- QR Check-In ---
class QRVerifyRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=200)


class QRGenerateOut(BaseModel):
    appointment_id: str
    reference_code: str
    token: str
    qr_image_base64: str
    expires_at: datetime
    is_used: bool


# --- Queue ---
class QueueStatusUpdate(BaseModel):
    status: QueueStatus


class QueueTokenOut(ORMModel):
    id: str
    appointment_id: str
    department_id: str
    doctor_id: str
    queue_date: date
    token_code: str
    token_number: int
    status: QueueStatus
    called_at: Optional[datetime]


# --- Notifications ---
class NotificationOut(ORMModel):
    id: str
    title: str
    message: str
    category: str
    delivery_channel: str
    is_read: bool
    created_at: datetime


# --- Audit ---
class AuditLogOut(ORMModel):
    id: str
    actor_user_id: Optional[str]
    actor_role: Optional[str]
    action: str
    resource_type: str
    resource_id: Optional[str]
    ip_address: Optional[str]
    status: str
    metadata_json: Optional[Dict[str, Any]]
    created_at: datetime


TokenResponse.model_rebuild()
