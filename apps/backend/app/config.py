
import os
import shutil
import logging
def load_secret(path):
    try:
        with open(path, "r") as f:
            return f.read().strip()
    except FileNotFoundError:
        raise RuntimeError("Secret file not found")



SECRET_KEY = load_secret("/run/secrets/secret_key")
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")
TEMPORARY_FILES_PATH="app/static/temporary_files"

#Check whether we want to save files locally or upload them to S3 bucket
is_prod = ENVIRONMENT == "production"
use_s3 = os.getenv("USE_S3", "Not given")  #Will be "True", "False", or "Not given"
if use_s3 == "Not given":
    USE_S3 = is_prod  #If not given, use S3 in production and local files in development
else:
    USE_S3 = use_s3.lower() =="true" #Otherwise let the environment variable dictate what we use


#If using a local postgres database, get the local password
if ENVIRONMENT == "development":
    POSTGRES_PWD = load_secret("/run/secrets/postgres_password")

#If using S3 for file storage, get the bucket name
if USE_S3:
    S3_BUCKET_NAME = os.getenv("S3_BUCKET_NAME", "")

#Inference mode: "grpc" (default) calls TensorFlow-Serving for real predictions;
#"mock" produces synthetic volumes with numpy only (no GPU, no models, no TF).
#Local dev/demo sets INFERENCE_MODE=mock in the environment.
INFERENCE_MODE = os.getenv("INFERENCE_MODE", "grpc").lower()

#Fast processing: when True, process_scan_task skips the slow ANTs SyN
#registration + N4 bias correction and only resamples, so CPU-only demos aren't
#dominated by preprocessing. The real pipeline runs when this is False (default).
FAST_PROCESSING = os.getenv("FAST_PROCESSING", "False").lower() == "true"

ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=180