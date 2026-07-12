import os
import uuid
from datetime import datetime, timedelta, timezone
import jwt
from jwt.exceptions import PyJWTError
from fastapi import HTTPException, status, Cookie
from fastapi.security import OAuth2PasswordBearer
from .models import TokenData
import redis
import logging


"""
This module provides utilities for handling authentication and authorization using JWT tokens.
This allows authenticated sessions to be maintained across requests.
"""


REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/1")

from .config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")
redis_pool = redis.ConnectionPool.from_url(REDIS_URL, decode_responses=True, max_connections=20)
redis_client = redis.Redis(connection_pool=redis_pool)      

def create_access_token(email: str, user_id: int):
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {
        "sub": email,
        "user_id": user_id,
        "exp": expire,
        "jti": jti
    }
    token = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    redis_client.setex(f"jti:{jti}", ACCESS_TOKEN_EXPIRE_MINUTES * 60, "active")
    return token


def revoke_token(jti: str):
    redis_client.delete(f"jti:{jti}")

def is_token_revoked(jti: str) -> bool:
    exists = redis_client.exists(f"jti:{jti}")
    return exists == 0

#def get_current_user(token: str = Depends(oauth2_scheme)):
def get_current_user(access_token: str = Cookie(None)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        if access_token is None:
            logging.info("Access token None")
            raise credentials_exception
            
        payload = jwt.decode(access_token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        user_id: int = payload.get("user_id")
        jti: str = payload.get("jti")
        if email is None or user_id is None or jti is None:
            raise credentials_exception
        token_data = TokenData(email=email, user_id=user_id, jti=jti)
    except PyJWTError:
        raise credentials_exception

    if is_token_revoked(token_data.jti):
        logging.info("Token revoked")
        raise HTTPException(status_code=401, detail="Token has been revoked")

    return token_data
