from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

import os

ENVIRONMENT = os.getenv("ENVIRONMENT", "development")
db_host = os.getenv("POSTGRES_HOST", "db")
db_name = os.getenv("POSTGRES_DB", "postgres")

if ENVIRONMENT == "production":
    #Production with aws database
    db_region = os.getenv("POSTGRES_REGION", "ap-northeast-2")
    db_secret_manager_name = os.getenv("POSTGRES_SECRET_MANAGER_NAME")
    import boto3
    import json
    import time

    _cached_creds = None
    _cache_time = 0
    CACHE_DURATION = 300  # 5 minutes

    def get_rds_credentials(secret_name):
        global _cached_creds, _cache_time
        current_time = time.time()
        
        if _cached_creds and (current_time - _cache_time) < CACHE_DURATION:
            return _cached_creds
            
        region = db_region
        client = boto3.client("secretsmanager", region_name=region)
        response = client.get_secret_value(SecretId=secret_name)
        secret = json.loads(response["SecretString"])
        
        _cached_creds = secret
        _cache_time = current_time
        return secret

    creds = get_rds_credentials(db_secret_manager_name)
    DATABASE_URL = f"postgresql://{creds['username']}:{creds['password']}@{db_host}:5432/{db_name}"

else:
    # Local dev
    from .config import POSTGRES_PWD
    db_user = os.getenv("POSTGRES_USER", "postgres")
    

    DATABASE_URL = f"postgresql://{db_user}:{POSTGRES_PWD}@{db_host}:5432/{db_name}"

engine = create_engine(
    DATABASE_URL,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,
    pool_recycle=3600
)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
