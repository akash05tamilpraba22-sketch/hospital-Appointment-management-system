"""Honest email notification service — never claims an email was sent when SMTP is unconfigured."""
from email.message import EmailMessage
import logging
import smtplib
from typing import Tuple

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import Notification

logger = logging.getLogger("medicare.email")
settings = get_settings()


def send_email_if_configured(recipient: str, subject: str, body: str) -> Tuple[bool, str]:
    """Attempts SMTP delivery only when credentials are configured.

    Returns (was_sent, delivery_channel_label).
    """
    if not settings.email_configured:
        logger.info("SMTP not configured; skipping external email delivery for subject=%r", subject)
        return False, "in_app"

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = recipient
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True, "email_sent"
    except Exception as exc:
        logger.warning("SMTP delivery failed (%s); keeping in-app notification only.", type(exc).__name__)
        return False, "in_app"


def create_notification(
    db: Session,
    *,
    user_id: str,
    recipient_email: str,
    title: str,
    message: str,
    category: str = "appointment",
    send_email: bool = False,
) -> Notification:
    delivery_channel = "in_app"
    if send_email:
        _, delivery_channel = send_email_if_configured(recipient_email, title, message)

    note = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category=category,
        delivery_channel=delivery_channel,
        is_read=False,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note
