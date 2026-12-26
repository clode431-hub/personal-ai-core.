import hashlib
import hmac
import os
import re
import threading

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import jwt

from app.core.database import SessionLocal
from app.core.ratelimit import SlidingWindowLimiter
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)
from app.models.entities import User, PasswordResetUse

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer = HTTPBearer()

ip_limiter = SlidingWindowLimiter(limit=20, window=300)
account_limiter = SlidingWindowLimiter(limit=5, window=300)
reset_limiter = SlidingWindowLimiter(limit=5, window=900)
# Argon2 требует много памяти: не больше двух хеширований одновременно.
hash_slots = threading.BoundedSemaphore(2)
DUMMY_HASH = hash_password("dummy-password-for-constant-time")
EMAIL = re.compile(r"[^@\\s]+@[^@\\s]+\\.[^@\\s]+")


def throttle(limiter, key):
    wait = limiter.retry_after(key)
    if wait:
        raise HTTPException(429, "Too many attempts", headers={"Retry-After": str(wait)})


def client_ip(request: Request):
    return request.client.host if request.client else "unknown"


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=10, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(max_length=128)


class PasswordResetRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    reset_token: str = Field(min_length=32, max_length=256)
    new_password: str = Field(min_length=10, max_length=128)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


@router.post("/register", status_code=201)
def register(data: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    if os.getenv("PERSONAL_AI_ALLOW_REGISTRATION") != "1":
        raise HTTPException(status_code=403, detail="Registration is closed")
    throttle(ip_limiter, client_ip(request))
    email = data.email.strip().lower()
    if not EMAIL.fullmatch(email):
        raise HTTPException(status_code=422, detail="Invalid email")

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    with hash_slots:
        hashed = hash_password(data.password)
    user = User(
        email=email,
        password_hash=hashed,
        role="member",
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email already registered")
    db.refresh(user)

    return {"id": user.id, "email": user.email, "role": user.role}


@router.post("/password-reset")
def reset_password(data: PasswordResetRequest, request: Request, db: Session = Depends(get_db)):
    throttle(reset_limiter, client_ip(request))
    configured_token = os.getenv("PERSONAL_AI_RESET_TOKEN", "")
    if len(configured_token.encode("utf-8")) < 32 or not hmac.compare_digest(
        data.reset_token, configured_token
    ):
        raise HTTPException(status_code=403, detail="Invalid or unavailable reset token")

    email = data.email.strip().lower()
    if not EMAIL.fullmatch(email):
        raise HTTPException(status_code=422, detail="Invalid email")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found")

    token_digest = hashlib.sha256(data.reset_token.encode("utf-8")).hexdigest()
    if db.query(PasswordResetUse).filter(PasswordResetUse.token_digest == token_digest).first():
        raise HTTPException(status_code=409, detail="This reset token has already been used")

    with hash_slots:
        user.password_hash = hash_password(data.new_password)
    db.add(PasswordResetUse(token_digest=token_digest))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This reset token has already been used")

    return {"status": "password_updated", "message": "Password updated. You can now sign in."}


@router.post("/login")
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    throttle(ip_limiter, client_ip(request))
    throttle(account_limiter, (client_ip(request), email))
    user = db.query(User).filter(User.email == email).first()

    with hash_slots:
        valid = verify_password(data.password, user.password_hash if user else DUMMY_HASH)
    if not user or not valid:
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is inactive")

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": {"id": user.id, "email": user.email, "role": user.role},
    }


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "role": user.role}
