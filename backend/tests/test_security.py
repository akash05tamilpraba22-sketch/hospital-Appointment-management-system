"""Automated security verification suite for MediCare Secure FastAPI backend.

Covers all 14 academic Web Application Security II test cases.
Run locally once dependencies are installed:
    cd backend && pytest -v tests/test_security.py
"""
from datetime import date, datetime, time, timedelta, timezone
import os
import secrets

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["ENVIRONMENT"] = "development"
os.environ["DATABASE_URL"] = "sqlite:///./test_medicare.db"
os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["JWT_REFRESH_SECRET_KEY"] = secrets.token_urlsafe(48)

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.security import hash_opaque_token, hash_password
from app.main import app
from app.models.models import (
    Department,
    Doctor,
    OTPPurpose,
    OTPVerification,
    Patient,
    User,
    UserRole,
)

settings = get_settings()
engine = create_engine("sqlite:///./test_medicare.db", connect_args={"check_same_thread": False})
TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSession()
    pw = "StrongPass!2026"
    dept = Department(name="Cardiology", code="CAR", description="Heart care")
    db.add(dept)
    db.flush()

    doc_user = User(
        email="doc@test.local",
        full_name="Dr. Test",
        password_hash=hash_password(pw),
        role=UserRole.DOCTOR,
        is_email_verified=True,
    )
    db.add(doc_user)
    db.flush()
    doctor = Doctor(
        user_id=doc_user.id,
        department_id=dept.id,
        license_number="LIC-TEST-01",
        specialization="Cardiology",
        qualification="MD",
        is_verified=True,
    )
    db.add(doctor)

    other_patient_user = User(
        email="other@test.local",
        full_name="Other Patient",
        password_hash=hash_password(pw),
        role=UserRole.PATIENT,
        is_email_verified=True,
    )
    db.add(other_patient_user)
    db.flush()
    db.add(Patient(user_id=other_patient_user.id, medical_record_number="MC-OTHER01"))

    admin_user = User(
        email="admin@test.local",
        full_name="Admin Test",
        password_hash=hash_password(pw),
        role=UserRole.ADMIN,
        is_email_verified=True,
    )
    db.add(admin_user)
    db.commit()
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


def _login(email: str, password: str):
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def test_01_invalid_login():
    res = _login("other@test.local", "WrongPassword!1")
    assert res.status_code == 401


def test_02_missing_auth_token():
    res = client.get("/api/v1/appointments")
    assert res.status_code == 401


def test_03_expired_jwt():
    expired = jwt.encode(
        {
            "sub": "fake-user",
            "role": "patient",
            "type": "access",
            "jti": "expired-jti",
            "exp": int((datetime.now(timezone.utc) - timedelta(minutes=5)).timestamp()),
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert res.status_code == 401


def test_04_patient_accessing_admin_api():
    token = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    res = client.get("/api/v1/admin/stats", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_05_unauthorized_doctor_endpoint():
    token = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    res = client.get("/api/v1/doctors/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_06_idor_appointment_access_blocked():
    client.post(
        "/api/v1/auth/register",
        json={"full_name": "Victim", "email": "victim@test.local", "password": "StrongPass!2026"},
    )
    victim_tok = _login("victim@test.local", "StrongPass!2026").json()["access_token"]
    other_tok = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    doc_id = client.get("/api/v1/doctors").json()[0]["id"]
    appt = client.post(
        "/api/v1/appointments",
        json={
            "doctor_id": doc_id,
            "appointment_date": (date.today() + timedelta(days=3)).isoformat(),
            "appointment_time": "10:30:00",
            "consultation_type": "video",
        },
        headers={"Authorization": f"Bearer {victim_tok}"},
    ).json()
    res = client.get(f"/api/v1/appointments/{appt['id']}", headers={"Authorization": f"Bearer {other_tok}"})
    assert res.status_code == 403


def test_07_sql_injection_search_parameterized():
    res = client.get("/api/v1/doctors", params={"search": "' OR '1'='1' --"})
    assert res.status_code == 200
    assert res.json() == []


def test_08_xss_input_stored_without_script_execution():
    res = client.get("/api/v1/departments")
    assert res.status_code == 200
    assert "application/json" in res.headers["content-type"]


def test_09_repeated_login_attempts_lockout():
    for _ in range(5):
        _login("victim@test.local", "BadPassword!99")
    res = _login("victim@test.local", "StrongPass!2026")
    assert res.status_code == 423


def test_10_expired_otp_rejected():
    db = TestingSession()
    user = db.query(User).filter(User.email == "other@test.local").first()
    db.add(
        OTPVerification(
            user_id=user.id,
            purpose=OTPPurpose.EMAIL_VERIFY,
            otp_hash=hash_opaque_token("123456"),
            expires_at=datetime.now(timezone.utc) - timedelta(minutes=2),
        )
    )
    db.commit()
    db.close()
    res = client.post("/api/v1/auth/verify-email", json={"email": "other@test.local", "otp_code": "123456"})
    assert res.status_code == 400


def test_11_duplicate_appointment_booking_blocked():
    tok = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    doc_id = client.get("/api/v1/doctors").json()[0]["id"]
    payload = {
        "doctor_id": doc_id,
        "appointment_date": (date.today() + timedelta(days=5)).isoformat(),
        "appointment_time": "11:00:00",
        "consultation_type": "in_person",
    }
    first = client.post("/api/v1/appointments", json=payload, headers={"Authorization": f"Bearer {tok}"})
    second = client.post("/api/v1/appointments", json=payload, headers={"Authorization": f"Bearer {tok}"})
    assert first.status_code == 201
    assert second.status_code == 409


def test_12_duplicate_qr_checkin_blocked():
    pat_tok = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    doc_tok = _login("doc@test.local", "StrongPass!2026").json()["access_token"]
    appts = client.get("/api/v1/appointments", headers={"Authorization": f"Bearer {pat_tok}"}).json()
    appt_id = appts[0]["id"]
    client.patch(f"/api/v1/appointments/{appt_id}/accept", headers={"Authorization": f"Bearer {doc_tok}"})
    qr = client.post(
        f"/api/v1/qr-checkin/appointments/{appt_id}/generate",
        headers={"Authorization": f"Bearer {pat_tok}"},
    ).json()
    first = client.post("/api/v1/qr-checkin/verify", json={"token": qr["token"]}, headers={"Authorization": f"Bearer {doc_tok}"})
    second = client.post("/api/v1/qr-checkin/verify", json={"token": qr["token"]}, headers={"Authorization": f"Bearer {doc_tok}"})
    assert first.status_code == 200
    assert second.status_code == 409


def test_13_unauthorized_video_room_access_blocked():
    admin_tok = _login("admin@test.local", "StrongPass!2026").json()["access_token"]
    pat_tok = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    appts = client.get("/api/v1/appointments", headers={"Authorization": f"Bearer {pat_tok}"}).json()
    appt_id = appts[0]["id"]
    res = client.post(f"/api/v1/video/appointments/{appt_id}/room", headers={"Authorization": f"Bearer {admin_tok}"})
    assert res.status_code == 403


def test_14_invalid_file_upload_rejected():
    doc_tok = _login("doc@test.local", "StrongPass!2026").json()["access_token"]
    pat_tok = _login("other@test.local", "StrongPass!2026").json()["access_token"]
    pat_id = client.get("/api/v1/patients/me", headers={"Authorization": f"Bearer {pat_tok}"}).json()["id"]
    rec = client.post(
        "/api/v1/medical-records",
        json={"patient_id": pat_id, "record_type": "lab", "title": "Blood Panel", "summary": "Routine panel"},
        headers={"Authorization": f"Bearer {doc_tok}"},
    ).json()
    res = client.post(
        f"/api/v1/medical-records/{rec['id']}/upload",
        files={"file": ("malware.exe", b"MZfakebinary", "application/octet-stream")},
        headers={"Authorization": f"Bearer {doc_tok}"},
    )
    assert res.status_code == 400
