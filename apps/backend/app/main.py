
import os
import ssl
import logging
import shutil
import sys
from fastapi import FastAPI
from contextlib import asynccontextmanager

from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.routes import auth, nifti, prediction, crud
import uvicorn
from . import models
from .db import engine

use_SSL = os.getenv("USE_SSL", "False").lower() == "true"

# os.environ["CUDA_DEVICE_ORDER"] = "PCI_BUS_ID"
# os.environ["CUDA_VISIBLE_DEVICES"] = "0"

logging.basicConfig(
    level=logging.INFO,
    format=f"%(asctime)s [PID: {os.getpid()}] %(levelname)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)

models.Base.metadata.create_all(bind=engine)



app = FastAPI()


if use_SSL:
    ssl_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ssl_context.load_cert_chain('./cert.pem', keyfile='./key.pem')

#autotune = tf.data.AUTOTUNE



app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000","http://13.125.18.127", "http://13.125.18.127:3000","http://scanner.ai-vbrain.com", "http://mri-scanner-frontend.vercel.app/scanner", "http://3.38.42.33", "http://3.38.42.33:3000", "http://3.38.42.33:8000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="/app/app/static"), name="static")

# Include routers
app.include_router(auth.router)
#app.include_router(user.router)
app.include_router(nifti.router)
app.include_router(prediction.router)
app.include_router(crud.router)

@app.get("/")
async def root():
    return {"message": "Welcome to my FastAPI app"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000)