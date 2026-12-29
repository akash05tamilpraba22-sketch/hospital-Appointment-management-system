"""MediCare Secure FastAPI application entrypoint."""
import logging

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, OperationalError, ProgrammingError

from app.core.config import get_settings
from app.core.database import engine
from app.routers import (
    admin,
    appointments,
    audit_logs,
    auth,
    departments,
    doctors,
    medical_records,
    notifications,
    patients,
    prescriptions,
    qr_checkin,
    queue,
    schedules,
    video_consultation,
)
from app.services.websocket_manager import ws_manager

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("medicare.api")

settings = get_settings()
limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none';"
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response


# Strict CORS allowlist (added LAST so it wraps all other middleware and error responses)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
    expose_headers=["X-MFA-Required"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    messages = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err.get("loc", []) if p != "body")
        msg = err.get("msg", "Invalid value")
        messages.append(f"{loc}: {msg}" if loc else msg)
    friendly = "; ".join(messages) or "Please check the submitted fields and try again."
    return JSONResponse(status_code=422, content={"detail": friendly})


@app.exception_handler(OperationalError)
async def db_operational_error_handler(request: Request, exc: OperationalError):
    logger.error("PostgreSQL connection error on %s: %s", request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "Database connection failed. Verify that PostgreSQL is running and "
                "DATABASE_URL in backend/.env has the correct host, port, database name, username, and password."
            )
        },
    )


@app.exception_handler(ProgrammingError)
async def db_programming_error_handler(request: Request, exc: ProgrammingError):
    logger.error("PostgreSQL schema error on %s: %s", request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "Database tables are missing or outdated. Run 'alembic upgrade head' "
                "inside the backend folder to create the required tables."
            )
        },
    )


@app.exception_handler(IntegrityError)
async def db_integrity_error_handler(request: Request, exc: IntegrityError):
    logger.warning("Database constraint violation on %s", request.url.path)
    return JSONResponse(
        status_code=409,
        content={"detail": "A record with the same unique information already exists."},
    )


@app.exception_handler(Exception)
async def global_safe_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    logger.exception("Unhandled server error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred. Please try again."},
    )


@app.get("/health", tags=["Health"])
def health_check():
    db_ok = False
    db_error = None
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except OperationalError:
        db_error = "PostgreSQL is unreachable or credentials in backend/.env are incorrect."
    except Exception as exc:
        logger.warning("Health check database probe failed: %s", type(exc).__name__)
        db_error = "PostgreSQL connection check failed."

    payload = {
        "status": "ok" if db_ok else "degraded",
        "service": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
        "database": "connected" if db_ok else "disconnected",
        "email_configured": settings.email_configured,
    }
    if db_error:
        payload["database_error"] = db_error
    return JSONResponse(status_code=200 if db_ok else 503, content=payload)


@app.websocket("/ws/queue/{department_id}")
async def queue_updates_ws(websocket: WebSocket, department_id: str):
    await ws_manager.connect_queue(department_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_queue(department_id, websocket)


prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(patients.router, prefix=prefix)
app.include_router(doctors.router, prefix=prefix)
app.include_router(departments.router, prefix=prefix)
app.include_router(schedules.router, prefix=prefix)
app.include_router(appointments.router, prefix=prefix)
app.include_router(prescriptions.router, prefix=prefix)
app.include_router(medical_records.router, prefix=prefix)
app.include_router(notifications.router, prefix=prefix)
app.include_router(qr_checkin.router, prefix=prefix)
app.include_router(video_consultation.router, prefix=prefix)
app.include_router(queue.router, prefix=prefix)
app.include_router(admin.router, prefix=prefix)
app.include_router(audit_logs.router, prefix=prefix)
