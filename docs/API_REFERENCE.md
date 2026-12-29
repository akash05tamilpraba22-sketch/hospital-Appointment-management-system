# MediCare Secure — FastAPI API Reference

Base prefix: `/api/v1` (Interactive OpenAPI docs available at `/docs` in non-production environments.)

| Module | Endpoints | Access |
|--------|-----------|--------|
| `auth` | `POST /register`, `/login`, `/refresh`, `/logout`, `/verify-email`, `/password-reset/request`, `/password-reset/confirm`, `/mfa/setup`, `/mfa/enable`, `GET /me` | Public / Authenticated |
| `patients` | `GET /patients/me`, `PATCH /patients/me` | Patient (own record) |
| `doctors` | `GET /doctors`, `GET /doctors/{id}`, `GET /doctors/me`, `PATCH /doctors/me` | Public / Doctor |
| `departments` | `GET /departments`, `POST /departments` | Public / Admin |
| `schedules` | `GET /schedules/doctor/{id}`, `GET /schedules/doctor/{id}/available-slots`, `POST /schedules/me` | Public / Doctor |
| `appointments` | `GET /appointments`, `POST /appointments`, `GET /appointments/{id}`, `PATCH /{id}/reschedule`, `/cancel`, `/accept`, `/reject`, `/complete` | RBAC + Ownership |
| `prescriptions` | `GET /prescriptions`, `POST /prescriptions` | Patient (own) / Assigned Doctor |
| `medical_records` | `GET /medical-records`, `POST /medical-records`, `POST /medical-records/{id}/upload` | RBAC + Relationship check |
| `notifications` | `GET /notifications`, `PATCH /notifications/{id}/read` | Authenticated (own) |
| `qr_checkin` | `POST /qr-checkin/appointments/{id}/generate`, `POST /qr-checkin/verify` | Patient / Doctor or Admin |
| `video_consultation` | `POST /video/appointments/{id}/room`, `WS /ws/video/{room_reference}?token=...` | Assigned Patient & Doctor |
| `queue` | `GET /queue`, `PATCH /queue/{token_id}`, `WS /ws/queue/{department_id}` | Authenticated / Doctor or Admin |
| `admin` | `GET /admin/stats`, `/patients`, `/doctors`, `/security/failed-logins`, `POST /admin/doctors`, `PATCH /admin/doctors/{id}/verify`, `/admin/users/{id}/status` | Admin only |
| `audit_logs` | `GET /audit-logs` | Admin only |
