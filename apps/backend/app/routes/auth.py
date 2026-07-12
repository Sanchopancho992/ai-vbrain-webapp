from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from .. import security, models, auth_bearer
from ..db import get_db
from fastapi import Response
import os
import logging

router = APIRouter()

from ..config import ACCESS_TOKEN_EXPIRE_MINUTES

use_SSL = os.getenv("USE_SSL", "False").lower() == "true"


@router.post("/api/register", response_model=models.TokenAckno)
def register(user_in: models.UserCreate,response: Response, db: Session = Depends(get_db)):
    existing = security.get_user_by_email(db, user_in.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = security.create_user(db, user_in)
    token = auth_bearer.create_access_token(user.email, user.id)

    response.set_cookie(
        key="access_token",
        value=token,
        httponly=False,
        secure=False,
        samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return {"msg": "Registration successful"}

@router.get("/api/login")
def getLogin():
    return {"msg": "Get Successful"}


@router.post("/api/login", response_model=models.TokenAckno)
def login(response: Response, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = security.get_user_by_email(db, form_data.username)
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    token = auth_bearer.create_access_token(user.email, user.id)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=False,
        secure=False,
        samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return {"msg": "Login successful"}

@router.post("/api/logout")
def logout(response: Response, current: models.TokenData = Depends(auth_bearer.get_current_user)):
    auth_bearer.revoke_token(current.jti)
    response.delete_cookie(key="access_token", path="/")
    return {"msg": "Logged out successful"}


@router.get("/api/auth/me")
def read_me(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    return {"email": current.email}

@router.get("/api/test-auth")
def test_auth(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    return {"authenticated": True, "email": current.email, "user_id": current.user_id}
