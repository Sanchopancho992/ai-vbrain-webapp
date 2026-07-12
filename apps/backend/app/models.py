from pydantic import BaseModel, EmailStr
from typing import Optional, List
from sqlalchemy import Column, Integer, String, DateTime, func
from .db import Base


#SCHEMAS
#----------------------------------------------------------
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenAckno(BaseModel):
    msg: str

class TokenData(BaseModel):
    email: Optional[str] = None
    jti: Optional[str] = None
    user_id: Optional[int] = None

class UserCreate(BaseModel):
    email: EmailStr
    password: str


# class User(BaseModel):
#     username: str
#     email: Optional[str] = None
#     full_name: Optional[str] = None
#     given_name: Optional[str] = None
#     family_name: Optional[str] = None
#     disabled: Optional[bool] = None

# class UserInDB(User):
#     hashed_password: str

class PredictionResult(BaseModel):
    vasculature_nifti_paths: List[str]
    lesion_prediction: Optional[str] = None
    secondary_lesion_prediction: Optional[str] = None

class TaskResult(BaseModel):
    task_id: Optional[str]            # For async predictions via Celery
    status: str  


#MODELS
#-----------------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
