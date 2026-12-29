"""Cryptographically secure QR code token generation & PNG encoding.

No patient name, diagnosis, or medical information is ever embedded in the QR payload.
"""
import base64
from io import BytesIO

import qrcode


def render_qr_png_base64(opaque_token: str) -> str:
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=3,
    )
    qr.add_data(opaque_token)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0F2137", back_color="#FFFFFF")
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"
