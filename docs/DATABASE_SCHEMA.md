# MediCare Secure — PostgreSQL Database Schema

All 16 normalized SQLAlchemy tables are defined in `backend/app/models/models.py` with UUID primary keys, foreign keys, unique constraints, indexes, and UTC timestamps.

| # | Table | Purpose | Key Constraints |
|---|-------|---------|-----------------|
| 1 | `users` | Auth accounts, roles, lockout counters, MFA flag | Unique `email`, indexed `role` |
| 2 | `departments` | Hospital clinical departments | Unique `name`, unique `code` |
| 3 | `patients` | Patient demographics & MRN | Unique FK `user_id`, unique `medical_record_number` |
| 4 | `doctors` | Doctor credentials, department, verification | Unique FK `user_id`, unique `license_number` |
| 5 | `doctor_schedules` | Recurring weekly clinic availability blocks | Unique `(doctor_id, day_of_week, start_time)` |
| 6 | `appointments` | Patient-doctor bookings & status | Unique `(doctor_id, appointment_date, appointment_time)`, unique `reference_code` |
| 7 | `medical_records` | Clinical notes & validated attachment metadata | FK `patient_id`, `doctor_id`, `appointment_id` |
| 8 | `prescriptions` | Structured digital prescriptions (JSON meds) | Unique FK `appointment_id` |
| 9 | `notifications` | User-scoped alerts with honest `delivery_channel` | Indexed `user_id`, `is_read` |
| 10 | `otp_verifications` | SHA-256 hashed OTP codes with expiry & attempts | Never stores plaintext OTP |
| 11 | `video_consultations` | CSPRNG WebRTC room refs, expiry, `recording_enabled=false` | Unique FK `appointment_id`, unique `room_reference` |
| 12 | `qr_checkins` | SHA-256 hashed opaque one-time check-in tokens | Unique FK `appointment_id`, unique `token_hash` |
| 13 | `queue_tokens` | Ordered daily department queue numbers | Unique `(department_id, queue_date, token_number)` |
| 14 | `audit_logs` | Immutable security & activity events | Scrubbed metadata JSON |
| 15 | `login_attempts` | Failed/successful authentication telemetry | Indexed `email`, `ip_address` |
| 16 | `revoked_tokens` | Revoked JWT access & refresh `jti` entries | Unique `jti`, indexed `expires_at` |
