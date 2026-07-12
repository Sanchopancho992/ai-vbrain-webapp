from fastapi import APIRouter, UploadFile, File, HTTPException, Response, Depends, Request
from fastapi.responses import FileResponse, JSONResponse
import os
import logging
import vtk
import numpy as np
import nibabel as nib
#from PIL import Image -- commented out on transfer to Github as not being used
import io
from skimage.filters import frangi
from ..services.image_processing import * 
from ..tasks.worker_tasks import process_scan_task, MRA_converter_task
from celery.result import AsyncResult
from app.celery_config import celery_app
router = APIRouter()
from .. import models, auth_bearer
from app.services.file_handling import (
    get_userID,
    get_local_user_directory,
    get_user_folder,
    find_nifti_file,
    get_S3_key_from_local_user_directory,
    serve_file,
    upload_to_s3_direct,
    get_user_nifti_files,
    make_user_nifti_dict,
    s3_file_exists,
    download_s3_to_tempfile,
    get_signed_url,
)
import boto3
from ..config import USE_S3
if USE_S3:
    from ..config import S3_BUCKET_NAME

from tempfile import NamedTemporaryFile

#Deal with a user posting an upload of  T1 Nifti scan
@router.post("/api/scanner/displayrooms/upload-nifti")
async def upload_nifti(nifti: UploadFile = File(...), current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)

    filename = nifti.filename
    if not (nifti.filename.endswith(".nii") or nifti.filename.endswith(".nii.gz")):
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only .nii and .nii.gz are allowed.",
        )
    

    #Get path to this users files, and make the directory if it doesnt already exist
    path = get_local_user_directory(get_user_folder(userID))
    if not os.path.exists(path):
        os.makedirs(path)
    file_path = os.path.join(path, "orig_"+filename)

    #Save a local copy at least until image processing is done
    with open(file_path, "wb") as f:
            f.write(await nifti.read())

    if USE_S3:
        #If we are using S3, also upload the file to the remote storage
        s3_key = get_S3_key_from_local_user_directory(file_path)
        await upload_to_s3_direct(nifti, s3_key)
        return {"status": "uploaded directly to S3"}
    
    return {"filename": filename}



@router.post("/api/scanner/displayrooms/upload-GT")
async def upload_nifti(type, nifti: UploadFile = File(...), current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)

    filename = nifti.filename
    if not (nifti.filename.endswith(".nii") or nifti.filename.endswith(".nii.gz")):
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only .nii and .nii.gz are allowed.",
        )
    

    #Get path to this users files, and make the directory if it doesnt already exist
    path = get_local_user_directory(get_user_folder(userID))
    if not os.path.exists(path):
        os.makedirs(path)
    file_path = os.path.join(path, "GT"+type+"_"+filename)

    #Save a local copy at least until image processing is done
    with open(file_path, "wb") as f:
            f.write(await nifti.read())

    if USE_S3:
        #If we are using S3, also upload the file to the remote storage
        s3_key = get_S3_key_from_local_user_directory(file_path)
        await upload_to_s3_direct(nifti, s3_key)
        return {"status": "uploaded directly to S3"}
    
    return {"filename": filename}

@router.get("/api/scanner/displayrooms/process-nifti")
async def process_nifti(prefix_to_process="orig", output_file_type = "T1", current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    logging.info(userID)

    logging.info("Processing user upload")

    file_path = find_nifti_file(prefix_to_process, userID)  # Automatically find a file starting with "orig"

    task = process_scan_task.delay(file_path, userID, output_file_type)

    return {"task_id": task.id, "status": "processing"}


#This route is used to allow the frontend to query the status of a celery task running in the background and know when it is complete
@router.get("/api/process/result/{task_id}")
def get_prediction_result(task_id: str):
    result = AsyncResult(task_id, app=celery_app)
    if result.ready():
        return {"status": "completed", "result": result.result}
    else:
        return {"status": "processing"}

@router.get("/api/scanner/displayrooms/get-nifti")
async def get_nifti(file_type: str, current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """
    Endpoint to retrieve a NIfTI file based on the requested file type.
    """
    logging.info(f"Received request for file_type: {file_type}")
    print("File type:", file_type)
    #Determine the s3_path to the file (i.e. the user folder) and also the absolute local path to the temporary files folder
    #This prepares us for both scenarios (USE_s3 or NOT USE_S3)
    s3_key = get_user_folder(userID)
    path = get_local_user_directory(s3_key)

    #Find all nifti files in the users directory
    files = get_user_nifti_files(userID)

    #Create a dictionary mapping scan types to their corresponding files in the directory
    nifti_files = make_user_nifti_dict(files)

    # Handle specific mappings for MRASAG_RAW and MRASAG_MODIFIED
    if file_type.upper() == "MRASAG_RAW":
        # Check if any file matches the MRASAG_RAW pattern
        nifti_to_return = next(
            (file for file in files if file.upper().startswith("MRASAG_RAW")), 
            None
        )
    elif file_type.upper() == "MRASAG_MODIFIED":
        # Check if any file matches the MRASAG_MODIFIED pattern
        nifti_to_return = next(
            (file for file in files if file.upper().startswith("MRASAG_MODIFIED")), 
            None
        )
    elif file_type.upper() == "GTMRASAG_RAWPROC":
        # Check if any file matches the MRASAG_MODIFIED pattern
        nifti_to_return = next(
            (file for file in files if file.upper().startswith("GTMRASAG_RAWPROC")), 
            None
        )
    elif file_type.upper() in nifti_files:
        # Match exact file types like T1, T2, PD, SWI, etc.
        nifti_to_return = nifti_files[file_type.upper()]
    elif file_type.upper() == "T1" or file_type.upper() == "CT":
        # Fallback to select the first file that does not match specific prefixes
        nifti_to_return = next(
            (
                file
                for prefix, file in nifti_files.items()
                if prefix not in ["PD", "SWI", "T2", "MRA", "MRASAG"]
            ),
            None,
        )
    else:
        logging.error(f"Requested file type '{file_type}' not found")
        raise HTTPException(status_code=404, detail="Requested file type not found")

    # If a valid file was found, return it
    if nifti_to_return:
        file_path = os.path.join(path, nifti_to_return)
        logging.info(f"Returning NIfTI file: {file_path}")

        

        try:
            # with open(file_path, "rb") as file:
            #     nifti_data = file.read()

            # return Response(
            #     content=nifti_data,
            #     media_type="application/octet-stream",
            #     headers={
            #         "Content-Disposition": f'attachment; filename="{nifti_to_return}"'
            #     },
            # )

            #This function will deal with whether to stream from S3 or locally 
            return serve_file(file_path)
        

        except Exception as e:
            logging.error(f"Error reading file {nifti_to_return}: {str(e)}")
            raise HTTPException(status_code=500, detail="Error reading file")

    # If no matching file found, raise 404
    logging.error(f"No matching file found for file_type: {file_type}")
    raise HTTPException(status_code=404, detail="NIfTI file not found")

#This route converts a segmented MRA into a .vtp 3D volume which can be rendered by Geometry Viewer in the frontend to see a 3D vasculature
@router.get("/api/scanner/displayrooms/convertMRA")
async def get_converted_MRA_vtp(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """
    Endpoint to retrieve a vtp file converted from an existing MRA_processed file
    """
    logging.info("Received request for MRA conversion from NIFTI to vtp")

    # Check if the user file directory exists
    path = get_local_user_directory(get_user_folder(userID))

    #Find all nifti files in the directory
    files = get_user_nifti_files(userID)

    #Create a dictionary mapping file types to their corresponding files
    nifti_files = make_user_nifti_dict(files)

    
    if nifti_files["MRASEG"] is not None:
        #Find the segmented MRA file if it exists
        nifti_to_return = nifti_files["MRASEG"]
    else:
        logging.error("Requested processed MRA file not found")
        raise HTTPException(status_code=404, detail="Requested processed MRA not found")

    # If a valid file was found, convert it
    if nifti_to_return:
        file_path = os.path.join(path, nifti_to_return)
        logging.info(f"Path to MRA NIFTI: {file_path}")

        try:
            #output_dir is the absolute path to the local directory in TEMPORARY_FILES where the vtp should be stored
            #IF we are instead storing in S3, this will get sorted in the worker task MRA_converter_task
            output_dir = get_local_user_directory(get_user_folder(userID))
            
            vtp_file_path = os.path.join(output_dir, "VTP_Converted_MRA")
            task = MRA_converter_task.delay(file_path, vtp_file_path)

            return {"task_id": task.id, "status": "processing"}
        except Exception as e:
            logging.error(f"Error converting file {nifti_to_return} to vtp: {str(e)}")
            raise HTTPException(status_code=500, detail="Error converting file")

    # If no matching file found, raise 404
    logging.error("No matching file found for processed MRA")
    raise HTTPException(status_code=404, detail="MRA NIfTI file not found")

@router.get("/api/scanner/displayrooms/get-2DMRAImage")
async def get_2DMRAImage(request: Request, image_axis: str, current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """
    Endpoint to retrieve a 2D projection of the MRA nifti corresponding to given image_axis
    """
    logging.info(f"Received request for 2D image axis: {image_axis}")


    files = get_user_nifti_files(userID)
    nifti_files = make_user_nifti_dict(files)

    
    if nifti_files["MRA"] is not None:
        nifti_to_return = nifti_files["MRA"]
    else:
        logging.error("Requested processed MRA file not found")
        raise HTTPException(status_code=404, detail="Requested processed MRA not found")

    # If a valid file was found, convert it
    axes_indexes = {"X":0, "Y":1, "Z":2}
    
    if nifti_to_return:
        if USE_S3:
            #Make the MRA image at the correct axis and return the directory that it shpuld be stored at in S3:
            s3_projected_file_key = make_MRA_Images_S3(nifti_to_return, image_axis, axes_indexes, userID)
            logging.info(f"s3 projected image file key {s3_projected_file_key}")

            #Generate a pre-signed URL which can be used to fetch the image 
            signed_url = get_signed_url(s3_projected_file_key)
            return JSONResponse(content={"url": signed_url})


        else:
            projectedFilePath = make_MRA_Images(nifti_to_return, image_axis, axes_indexes, userID)
            rel_path = os.path.relpath(projectedFilePath, "app/static")
            image_url = request.url_for("static", path=rel_path)
            image_url = str(image_url)

            # 4. Return JSON with the image URL
            return JSONResponse(content={"url": image_url})


    else:
        # If no matching file found, raise 404
        logging.error("No MRA nifti file found")
        raise HTTPException(status_code=404, detail="NIfTI file not found")


def make_MRA_Images(nifti_to_return, image_axis, axes_indexes, userID):

    """
    Creates a projection of the semgented MRA along the given axis.
    Returns the path of the saved 2D image projection.
    """


    projectedFileName = nifti_to_return + "_" + image_axis +".png"
    path = get_local_user_directory(get_user_folder(userID))
    projectedFilePath = os.path.join(path, projectedFileName)
    
    if not os.path.exists(projectedFilePath):
        try:
            mra_volume_path = os.path.join(path, nifti_to_return)
            mra_volume = nib.load(mra_volume_path).get_fdata()
            newProjectedImage = MRA_volume_to_projection(mra_volume, axes_indexes, image_axis)
            # -- SAVE THE IMAGE --
            os.makedirs(path, exist_ok=True)
            cv2.imwrite(projectedFilePath,newProjectedImage)
        except Exception:
            raise HTTPException(status_code=500, detail="Error reading or projecting the MRA volume")
    return projectedFilePath
    


def make_MRA_Images_S3(nifti_to_return, image_axis, axes_indexes, userID):

    """
    Creates a projection of the semgented MRA along the given axis, and upload it to S3.
    Returns the directory of the 2D projected image in S3.
    """
    projectedFileName = nifti_to_return + "_" + image_axis +".png"
    s3_user_key = get_user_folder(userID)
    s3_projected_file_key = os.path.join(s3_user_key, projectedFileName)
    
    if not s3_file_exists(s3_projected_file_key):
        try:
            mra_volume_path = os.path.join(s3_user_key, nifti_to_return)
            logging.info(f"Mra volume path {mra_volume_path}")

            #We download the MRA volume into temporary storage, stored at temp_path
            temp_path = download_s3_to_tempfile(mra_volume_path, suffix = ".nii.gz" )

            mra_volume = nib.load(temp_path).get_fdata()

            newProjectedImage = MRA_volume_to_projection(mra_volume, axes_indexes, image_axis)

            
            # -- SAVE THE IMAGE --
            with NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                image_temp_path = tmp.name
                cv2.imwrite(image_temp_path, newProjectedImage)

            # 2. Upload to S3
            s3=boto3.client("s3")
            s3.upload_file(image_temp_path, S3_BUCKET_NAME, s3_projected_file_key)

            # 3. Clean up local temp files
            os.remove(image_temp_path)
            os.remove(temp_path)

        except Exception:
            raise HTTPException(status_code=500, detail="Error reading or projecting the MRA volume")
    return s3_projected_file_key

def MRA_volume_to_projection(mra_volume, axes_indexes, image_axis):
    
    #mra_volume = normalize(mra_volume)
    
    # --- OPTION 1: Frangi filter image ---
    #projectedImage = np.amax(mra_volume, axis=axes_indexes[image_axis])
    #May also wish to add enhanceLesion and adjustContrast functions here
    #projectedImage = frangi(projectedImage.astype(np.float32) / 255.0, sigmas=[1, 2, 3, 4], beta=10.1, gamma=0.00005)
    #projectedImage = cv2.rotate(projectedImage, cv2.ROTATE_90_COUNTERCLOCKWISE)
    #projectedImage = (projectedImage*255).astype(np.uint8)
    
    #---- OPTION2: ADD COLORMAPPING BASED ON VESSEL THICKNESS---
    projectedImage = np.amax(np.abs(simulate_mfv(mra_volume)), axis=axes_indexes[image_axis])
    #mfv_mip_data = generate_mip(np.abs(simulated_mfv_data), axis=2)  #- not needed, to be cleaned
    max_val = projectedImage.max()
    min_val = projectedImage.min()
    if max_val - min_val == 0:
        projectedImage =  np.zeros_like(projectedImage) 
    else:
        projectedImage = (projectedImage - min_val) / (max_val - min_val)
        
    projectedImage = cv2.rotate(projectedImage, cv2.ROTATE_90_COUNTERCLOCKWISE)
    if image_axis != "Z":
        #This flip is needed when the MRA volumes are given with the nose pointing towards the top of the screen
        #It may need to be updated if the way we present MRA changes
        projectedImage = cv2.flip(projectedImage, 1)
    projectedImage = (projectedImage*255).astype(np.uint8)
    newProjectedImage = cv2.applyColorMap(projectedImage, cv2.COLORMAP_JET)
    return newProjectedImage

#I dont think this route is used anymore
# @router.get("/scanner/displayrooms/get-t1-nifti")
# async def get_t1_nifti():
#     logging.info("Received request for T1 NIfTI file")

#     path = TEMPORARY_FILES_PATH
#     if not os.path.exists(path):
#         logging.error("No files found in the directory")
#         raise HTTPException(status_code=404, detail="No files found")

#     files = os.listdir(path)
#     t1_file = next(
#         (file for file in files if file.upper().startswith("T1") and (file.endswith(".nii") or file.endswith(".nii.gz"))),
#         None
#     )

#     if t1_file:
#         file_path = os.path.join(TEMPORARY_FILES_PATH, t1_file)
#         logging.info(f"Returning T1 NIfTI file: {file_path}")
#         try:
#             with open(file_path, "rb") as file:
#                 nifti_data = file.read()
#             return Response(
#                 content=nifti_data,
#                 media_type="application/octet-stream",
#                 headers={
#                     "Content-Disposition": f'attachment; filename="{t1_file}"'
#                 },
#             )
#         except Exception as e:
#             logging.error(f"Error reading file {t1_file}: {str(e)}")
#             raise HTTPException(status_code=500, detail="Error reading file")

#     logging.error("T1 NIfTI file not found")
#     raise HTTPException(status_code=404, detail="T1 NIfTI file not found")
