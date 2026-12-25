"""JWT + Argon2. Секрет читается лениво — CLI-утилиты не требуют .env."""
import os
from datetime import datetime, timedelta, timezone
from functools import lru_cache

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash

load_dotenv()

ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 60
password_hash = PasswordHash.recommended()


@lru_cache(maxsize=1)
def _secret() -> str:
    key = os.getenv("PERSONAL_AI_SECRET")
    if not key:
        raise RuntimeError(
            "PERSONAL_AI_SECRET is missing. "
            "Скопируйте .env.example → .env и задайте секрет ≥ 32 байт.\n"
            "Сгенерировать: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    if len(key.encode("utf-8")) < 32:
        raise RuntimeError("PERSONAL_AI_SECRET must be at least 32 bytes")
    return key


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def create_access_token(user_id: int) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expires}
    return jwt.encode(payload, _secret(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, _secret(), algorithms=[ALGORITHM])
