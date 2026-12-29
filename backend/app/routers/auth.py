"""Authentication router: Argon2id, JWT access/refresh rotation, lockout, email OTP, TOTP MFA, revocation."""
from datetime import datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
import jwt
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_audit_event
from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_client_ip, get_current_user
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    generate_mfa_secret,
    generate_numeric_otp,
    get_mfa_provisioning_uri,
    hash_opaque_token,
    hash_password,
    validate_password_policy,
    verify_mfa_code,
    verify_opaque_token,
    verify_password,
)
from app.models.models import (
    LoginAttempt,
    OTPPurpose,
    OTPVerification,
    Patient,
    RevokedToken,
    User,
    UserRole,
)
from app.schemas.schemas import (
    LoginRequest,
    MFAEnableConfirm,
    OTPVerifyRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RefreshRequest,
    RegisterPatientRequest,
    RegisterPatientResponse,
    TokenResponse,
    UserPublic,
)
from app.services.email_service import create_notification, send_email_if_configured

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


def _generate_unique_patient_id(db: Session) -> str:
    for _ in range(10):
        candidate = f"PAT-{uuid.uuid4().hex[:8].upper()}"
        if not db.query(Patient.id).filter(Patient.medical_record_number == candidate).first():
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not generate a unique Patient ID. Please try again.",
    )


@router.post("/register", response_model=RegisterPatientResponse, status_code=status.HTTP_201_CREATED)
def register_patient(payload: RegisterPatientRequest, request: Request, db: Session = Depends(get_db)):
    ok, msg = validate_password_policy(payload.password)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    email_norm = payload.email.lower().strip()
    if db.query(User.id).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.PATIENT,
        is_active=True,
        is_email_verified=False,
    )
    try:
        db.add(user)
        db.flush()

        mrn = _generate_unique_patient_id(db)
        patient = Patient(
            user_id=user.id,
            medical_record_number=mrn,
            age=payload.age,
            date_of_birth=payload.date_of_birth,
            blood_group=payload.blood_group,
            gender=payload.gender,
            reason_for_visit=payload.reason_for_visit,
        )
        db.add(patient)

        raw_otp = generate_numeric_otp(6)
        otp_record = OTPVerification(
            user_id=user.id,
            purpose=OTPPurpose.EMAIL_VERIFY,
            otp_hash=hash_opaque_token(raw_otp),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
        )
        db.add(otp_record)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        if db.query(User.id).filter(User.email == email_norm).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not complete registration due to a duplicate identifier. Please retry.",
        )

    sent, channel = send_email_if_configured(
        user.email,
        "Verify your MediCare Secure account",
        f"Your verification code is {raw_otp}. It expires in {settings.OTP_EXPIRE_MINUTES} minutes.",
    )
    create_notification(
        db,
        user_id=user.id,
        recipient_email=user.email,
        title="Welcome to MediCare Secure",
        message=(
            f"Your patient account has been created with Patient ID {mrn}. "
            + ("A verification code was sent to your email." if sent else "Email delivery is not configured on this server.")
        ),
        category="security",
        send_email=False,
    )
    record_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role.value,
        action="auth.register_patient",
        resource_type="user",
        resource_id=user.id,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        metadata={"email_delivery": channel, "patient_id": mrn},
    )
    return RegisterPatientResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        is_email_verified=user.is_email_verified,
        mfa_enabled=user.mfa_enabled,
        created_at=user.created_at,
        patient_id=mrn,
        medical_record_number=mrn,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    ip = get_client_ip(request)
    user = db.query(User).filter(User.email == email_norm).first()
    now = datetime.now(timezone.utc)

    if not user:
        db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=False, failure_reason="invalid_credentials"))
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if user.locked_until and user.locked_until > now:
        db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=False, failure_reason="account_locked"))
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Account temporarily locked due to repeated failed login attempts. Try again later.",
        )

    if not user.is_active:
        db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=False, failure_reason="account_deactivated"))
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    if not verify_password(payload.password, user.password_hash):
        user.failed_login_count += 1
        reason = "invalid_credentials"
        if user.failed_login_count >= settings.MAX_FAILED_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=settings.LOCKOUT_MINUTES)
            reason = "lockout_triggered"
        db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=False, failure_reason=reason))
        db.commit()
        record_audit_event(
            db,
            actor_user_id=user.id,
            actor_role=user.role.value,
            action="auth.login_failed",
            resource_type="user",
            resource_id=user.id,
            ip_address=ip,
            status="failure",
            metadata={"reason": reason},
        )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if payload.expected_role and user.role != payload.expected_role:
        db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=False, failure_reason="role_mismatch"))
        db.commit()
        record_audit_event(
            db,
            actor_user_id=user.id,
            actor_role=user.role.value,
            action="auth.login_role_mismatch",
            resource_type="user",
            resource_id=user.id,
            ip_address=ip,
            status="blocked",
            metadata={"expected_role": payload.expected_role.value},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account cannot sign in through the {payload.expected_role.value} portal.",
        )

    if user.mfa_enabled:
        if not payload.mfa_code or not verify_mfa_code(user.mfa_secret or "", payload.mfa_code):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Valid MFA authenticator code required",
                headers={"X-MFA-Required": "true"},
            )

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = now
    db.add(LoginAttempt(email=email_norm, ip_address=ip, was_successful=True))
    db.commit()

    access_token, _, _ = create_access_token(user.id, user.role.value)
    refresh_token, _, _ = create_refresh_token(user.id, user.role.value)

    record_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role.value,
        action="auth.login_success",
        resource_type="user",
        resource_id=user.id,
        ip_address=ip,
        user_agent=request.headers.get("user-agent"),
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserPublic.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        decoded = decode_refresh_token(payload.refresh_token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    if decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    old_jti = decoded["jti"]
    if db.query(RevokedToken).filter(RevokedToken.jti == old_jti).first():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token already revoked")

    user = db.query(User).filter(User.id == decoded["sub"]).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account unavailable")

    # Rotate refresh token by revoking the old one
    db.add(
        RevokedToken(
            jti=old_jti,
            user_id=user.id,
            token_type="refresh",
            expires_at=datetime.fromtimestamp(decoded["exp"], tz=timezone.utc),
        )
    )
    db.commit()

    access_token, _, _ = create_access_token(user.id, user.role.value)
    new_refresh, _, _ = create_refresh_token(user.id, user.role.value)
    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserPublic.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    request: Request,
    payload: RefreshRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        raw_access = auth_header.split(" ", 1)[1].strip()
        try:
            decoded = jwt.decode(
                raw_access,
                settings.JWT_SECRET_KEY,
                algorithms=[settings.JWT_ALGORITHM],
            )
            if not db.query(RevokedToken).filter(RevokedToken.jti == decoded["jti"]).first():
                db.add(
                    RevokedToken(
                        jti=decoded["jti"],
                        user_id=current_user.id,
                        token_type="access",
                        expires_at=datetime.fromtimestamp(decoded["exp"], tz=timezone.utc),
                    )
                )
        except jwt.PyJWTError:
            pass

    if payload and payload.refresh_token:
        try:
            decoded_ref = decode_refresh_token(payload.refresh_token)
            if not db.query(RevokedToken).filter(RevokedToken.jti == decoded_ref["jti"]).first():
                db.add(
                    RevokedToken(
                        jti=decoded_ref["jti"],
                        user_id=current_user.id,
                        token_type="refresh",
                        expires_at=datetime.fromtimestamp(decoded_ref["exp"], tz=timezone.utc),
                    )
                )
        except jwt.PyJWTError:
            pass

    db.commit()
    record_audit_event(
        db,
        actor_user_id=current_user.id,
        actor_role=current_user.role.value,
        action="auth.logout",
        resource_type="user",
        resource_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Signed out and tokens revoked"}


@router.post("/verify-email")
def verify_email(payload: OTPVerifyRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification request")

    record = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.user_id == user.id,
            OTPVerification.purpose == OTPPurpose.EMAIL_VERIFY,
            OTPVerification.is_used == False,  # noqa: E712
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    now = datetime.now(timezone.utc)
    if not record or record.expires_at < now or record.attempts >= 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP expired or invalid")

    record.attempts += 1
    if not verify_opaque_token(payload.otp_code, record.otp_hash):
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect OTP code")

    record.is_used = True
    user.is_email_verified = True
    db.commit()
    return {"message": "Email address verified successfully"}


@router.post("/password-reset/request")
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    # Always return generic message to avoid user enumeration
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if user:
        raw_otp = generate_numeric_otp(6)
        db.add(
            OTPVerification(
                user_id=user.id,
                purpose=OTPPurpose.PASSWORD_RESET,
                otp_hash=hash_opaque_token(raw_otp),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
            )
        )
        db.commit()
        send_email_if_configured(
            user.email,
            "MediCare Secure password reset code",
            f"Your password reset OTP is {raw_otp}. Expires in {settings.OTP_EXPIRE_MINUTES} minutes.",
        )
    return {"message": "If the account exists, a password reset instruction has been processed."}


@router.post("/password-reset/confirm")
def confirm_password_reset(payload: PasswordResetConfirm, request: Request, db: Session = Depends(get_db)):
    ok, msg = validate_password_policy(payload.new_password)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OTP or email")

    record = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.user_id == user.id,
            OTPVerification.purpose == OTPPurpose.PASSWORD_RESET,
            OTPVerification.is_used == False,  # noqa: E712
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    if not record or record.expires_at < datetime.now(timezone.utc) or record.attempts >= 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP expired or invalid")

    record.attempts += 1
    if not verify_opaque_token(payload.otp_code, record.otp_hash):
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect OTP code")

    record.is_used = True
    user.password_hash = hash_password(payload.new_password)
    user.failed_login_count = 0
    user.locked_until = None
    db.commit()
    record_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role.value,
        action="auth.password_reset_completed",
        resource_type="user",
        resource_id=user.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Password updated successfully"}


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/mfa/setup")
def setup_mfa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    secret = generate_mfa_secret()
    current_user.mfa_secret = secret
    current_user.mfa_enabled = False
    db.commit()
    return {
        "secret": secret,
        "provisioning_uri": get_mfa_provisioning_uri(secret, current_user.email),
    }


@router.post("/mfa/enable")
def enable_mfa(payload: MFAEnableConfirm, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user.mfa_secret or not verify_mfa_code(current_user.mfa_secret, payload.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid authenticator code")
    current_user.mfa_enabled = True
    db.commit()
    return {"message": "Multi-factor authentication enabled"}
