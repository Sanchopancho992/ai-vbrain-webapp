
from fastapi import APIRouter
from ..services.image_processing import *  # load_imageM, dive2, load_imageS, load_iu, load_imageD,apply_colormap,crop_to_central_region, rotate_3d_image, sharpen_3d_image,adjust_contrast, enhance_lesion
from ..models import TaskResult
import os
from ..tasks.worker_tasks import process_and_predict_task, process_and_predict_MRA_task, process_and_predict_mrasag_task, predict_vasculature_task
from celery.result import AsyncResult
from app.celery_config import celery_app
from fastapi import APIRouter, Depends, HTTPException, status
from .. import models, auth_bearer
from app.services.file_handling import (
    get_userID,
    find_nifti_file,
    get_local_user_directory,
    get_user_folder,
    get_s3_files_in_directory,
    get_signed_url
)
# from skimage.filters import frangi
#from scipy.ndimage import flip
from ..config import USE_S3
router = APIRouter()






# Endpoint to predict T2 using the T1 file from the temporary directory
@router.post("/api/predict/t2", response_model=TaskResult)
async def predict_t2(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)
    task = process_and_predict_task.delay(file_path, "T2", userID)

    return {"task_id": task.id, "status": "processing"}



# Endpoint to predict PD using the T1 file from the temporary directory
@router.post("/api/predict/pd", response_model=TaskResult)
async def predict_pd(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)  # Automatically find a file starting with "T1"
    task = process_and_predict_task.delay(file_path, "PD", userID)

    return {"task_id": task.id, "status": "processing"}


# Endpoint to predict SWI using the T1 file from the temporary directory
@router.post("/api/predict/swi", response_model=TaskResult)
async def predict_swi(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    print(auth_bearer.get_current_user)
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)  # Automatically find a file starting with "T1"
    task = process_and_predict_task.delay(file_path, "SWI", userID)
    return {"task_id": task.id, "status": "processing"}


@router.post("/api/predict/dwi", response_model=TaskResult)
async def predict_dw(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)
    task = process_and_predict_task.delay(file_path, "DWI", userID)
    return {"task_id": task.id, "status": "processing"}


@router.post("/api/predict/mra", response_model=TaskResult)
async def predict_mra(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)
    task = process_and_predict_MRA_task.delay(file_path, "MRA", userID)
    return {"task_id": task.id, "status": "processing"}

@router.post("/api/predict/flair", response_model=TaskResult)
async def predict_flair(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)
    task = process_and_predict_task.delay(file_path, "FLAIR", userID)

    return {"task_id": task.id, "status": "processing"}


@router.post("/api/predict/adc", response_model=TaskResult)
async def predict_adc(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    file_path = find_nifti_file("T1", userID)
    task = process_and_predict_task.delay(file_path, "ADC", userID)

    return {"task_id": task.id, "status": "processing"}


#This is used for V2 of MRA predictions where we inspect the vasculature slice by slice
@router.post("/api/predict/") 
async def predict_vasculature(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """Endpoint to predict vasculature using a pre-existing NIfTI file."""
    # Find the NIfTI file with a specific prefix 
    file_path = find_nifti_file("T1", userID)

    task = predict_vasculature_task.delay(file_path, userID)

    return {"task_id": task.id, "status": "processing"}

#Query the result of celery task:
@router.get("/api/predict/result/{task_id}")
def get_prediction_result(task_id: str):
    result = AsyncResult(task_id, app=celery_app)
    if result.ready():
        return {"status": "completed", "result": result.result}
    else:
        return {"status": "processing"}


@router.get("/api/slices/")
async def get_slices(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    """Endpoint to retrieve the list of predicted slices."""
    userID = get_userID(current)

    if USE_S3:
        #List all the file names saved under the slices folder in S3
        keys = get_s3_files_in_directory(os.path.join(get_user_folder(userID), "slices"))

        #Sort these in ascending slice order
        sorted_keys = sorted(keys, key=lambda x: int(x.split("_")[-1].split(".")[0]))

        #Get pre-signed S3 URLS for each slice which can be fetched from the frontend and return
        slices =  [
        get_signed_url( key)
        for key in sorted_keys]

        #Return the URLs directly
        return {"slices": "", "s3_urls": slices}
    else:
        path = os.path.join(get_local_user_directory(get_user_folder(userID)), "slices")
        app_rel_path = "/"+path.split("/", 1)[1]


        slices = [
            f"{app_rel_path}/{f}" for f in os.listdir(path) if f.endswith(".png")
        ]
        slices_sorted = sorted(slices, key=lambda x: int(x.split("_")[-1].split(".")[0]))

        #Return the directory to the images within the backend local storage, which will be fetched from the frontend using the backend domain
        return {"slices": slices_sorted, "s3_urls": ""}


@router.post("/api/predict/mrasag_modified", response_model=TaskResult)
async def predict_mrasag_modified(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """Predict MRASAG with cropping and enhancements."""
    file_path = find_nifti_file("T1", userID)  # Automatically find a file starting with "T1"
    task = process_and_predict_mrasag_task.delay(file_path, userID, apply_cropping=True, apply_adjustments=True)

    return {"task_id": task.id, "status": "processing"}

@router.post("/api/predict/mrasag_raw", response_model=TaskResult)
async def predict_mrasag_raw(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """Predict MRASAG without cropping or enhancements."""
    file_path = find_nifti_file("T1", userID)  # Automatically find a file starting with "T1"
    task = process_and_predict_mrasag_task.delay(file_path, userID, apply_cropping=False, apply_adjustments=False)

    return {"task_id": task.id, "status": "processing"}

