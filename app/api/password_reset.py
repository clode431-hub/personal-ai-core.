import hashlib
import os
import secrets
import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.ratelimit import SlidingWindowLimiter
from app.core.security import hash_password
from app.models.entities import User
from app.models.password_reset import PasswordResetCode

router = APIRouter(prefix="/auth/password-reset", tags=["Password recovery"])
ip_limiter = SlidingWindowLimiter(limit=5, window=900)
confirm_limiter = SlidingWindowLimiter(limit=10, window=900)

class RequestCode(BaseModel):
    email: str = Field(min_length=5, max_length=255)

class ConfirmCode(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=10, max_length=128)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def send_code(email: str, code: str):
    host = os.getenv("SMTP_HOST", "smtp.mail.me.com")
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASSWORD", "")
    sender = os.getenv("SMTP_FROM", username)
    if not all((host, username, password, sender)):
        raise RuntimeError("SMTP is not configured")
    msg = EmailMessage()
    msg["Subject"] = "PERSONAL AI CORE — код восстановления"
    msg["From"] = sender
    msg["To"] = email
    msg.set_content(
        f"Код восстановления пароля: {code}\n\n"
        "Код действует 10 минут и может быть использован только один раз. "
        "Если вы не запрашивали восстановление, проигнорируйте это письмо."
    )
    with smtplib.SMTP(host, port, timeout=15) as smtp:
        smtp.ehlo()
        smtp.starttls()
        smtp.ehlo()
        smtp.login(username, password)
        smtp.send_message(msg)

def digest(email: str, code: str) -> str:
    secret = os.getenv("PERSONAL_AI_SECRET", "")
    return hashlib.sha256(f"{secret}:{email}:{code}".encode()).hexdigest()

@router.post("/request")
def request_code(data: RequestCode, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    wait = ip_limiter.retry_after(ip)
    if wait:
        raise HTTPException(429, "Too many attempts", headers={"Retry-After": str(wait)})
    email = data.email.strip().lower()
    user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
    if user:
        code = f"{secrets.randbelow(1_000_000):06d}"
        now = datetime.utcnow()
        db.query(PasswordResetCode).filter(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used.is_(False)
        ).update({"used": True})
        record = PasswordResetCode(
            user_id=user.id,
            code_hash=digest(email, code),
            expires_at=now + timedelta(minutes=10),
            attempts=0,
            used=False,
        )
        db.add(record)
        db.commit()
        try:
            send_code(email, code)
        except Exception:
            db.delete(record)
            db.commit()
            raise HTTPException(503, "Не удалось отправить письмо. Проверьте настройки почты сервера.")
    return {"message": "Если аккаунт существует, код восстановления отправлен на его почту."}

@router.post("/confirm")
def confirm_code(data: ConfirmCode, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    wait = confirm_limiter.retry_after(ip)
    if wait:
        raise HTTPException(429, "Too many attempts", headers={"Retry-After": str(wait)})
    email = data.email.strip().lower()
    user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(400, "Неверный или просроченный код.")
    record = db.query(PasswordResetCode).filter(
        PasswordResetCode.user_id == user.id,
        PasswordResetCode.used.is_(False)
    ).order_by(PasswordResetCode.id.desc()).first()
    now = datetime.utcnow()
    if not record or record.expires_at <= now or record.attempts >= 5:
        raise HTTPException(400, "Неверный или просроченный код.")
    record.attempts += 1
    if not secrets.compare_digest(record.code_hash, digest(email, data.code)):
        db.commit()
        raise HTTPException(400, "Неверный или просроченный код.")
    record.used = True
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"message": "Пароль изменён. Теперь войдите в приложение с новым паролем."}
