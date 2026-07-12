import os
import shutil
import logging
from fastapi import APIRouter, HTTPException, Depends
from .. import models, auth_bearer
from app.services.file_handling import (
    get_userID,
    get_user_folder,
    get_local_user_directory,
    delete_all_with_prefix
)
# Create a new router for the CRUD operations
router = APIRouter()
from ..config import USE_S3


#This function deletes all temporary files, both in the temporary_files local volume and on S3 (if S3 storage is being used)
@router.delete("/api/delete-temporary-files", response_model=dict)
async def delete_temporary_files(current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """
    Endpoint to delete all files in the temporary_files folder and all PNG files in the temp folder.
    """
    user_s3_key = get_user_folder(userID)
    path = get_local_user_directory(user_s3_key)

    

    # Delete files in the path
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Temporary files folder not found.")

    try:
        # Delete all contents of the local path folder
        for filename in os.listdir(path):
            file_path = os.path.join(path, filename)
            try:
                if os.path.isfile(file_path) or os.path.islink(file_path):
                    os.unlink(file_path)  # Remove the file
                elif os.path.isdir(file_path):
                    shutil.rmtree(file_path)  # Remove the directory and all its contents
            except Exception as e:
                logging.error(f"Failed to delete {file_path}. Reason: {e}")
                raise HTTPException(
                    status_code=500, detail=f"Failed to delete {file_path}. Reason: {str(e)}"
                )
        

        if USE_S3:
            #Find all files for this user in the S3 bucket and delete them
            result = delete_all_with_prefix(user_s3_key)
            if result["errors"]:
                raise HTTPException(status_code=500, detail=result["errors"])

        #The path below should no longer exist in this new version. This code can be deleted after testing this version works
        #-----------------------------------------------------------------------------------------------------------------------
        # # Delete all PNG files in the TEMP_FILES_PATH
        # if os.path.exists(TEMP_FILES_PATH):
        #     for filename in os.listdir(TEMP_FILES_PATH):
        #         file_path = os.path.join(TEMP_FILES_PATH, filename)
        #         try:
        #             if filename.endswith(".png") and os.path.isfile(file_path):
        #                 os.unlink(file_path)  # Remove the PNG file
        #         except Exception as e:
        #             logging.error(f"Failed to delete {file_path}. Reason: {e}")
        #             raise HTTPException(
        #                 status_code=500, detail=f"Failed to delete {file_path}. Reason: {str(e)}"
        #             )

        return {"message": "Temporary files and S3 files deleted successfully."}

    except Exception as e:
        logging.error(f"Error deleting temporary files: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error deleting temporary files: {str(e)}")



#Delete any file which has prefix in its file name
@router.delete("/api/delete-file", response_model=dict)
async def delete_file(prefix, current: models.TokenData = Depends(auth_bearer.get_current_user)):
    userID = get_userID(current)
    """
    Endpoint to delete all files in the temporary_files folder and all PNG files in the temp folder.
    """
    user_s3_key = get_user_folder(userID)
    path = get_local_user_directory(user_s3_key)

    

    # Delete files in the path
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Temporary files folder not found.")

    try:
        # Delete all matching contents of the local path folder
        for filename in os.listdir(path):
            if filename.startswith(prefix):
                file_path = os.path.join(path, filename)
                
                try:
                    if os.path.isfile(file_path) or os.path.islink(file_path):
                        os.unlink(file_path)  # Remove the file
                    elif os.path.isdir(file_path):
                        shutil.rmtree(file_path)  # Remove the directory and all its contents
                except Exception as e:
                    logging.error(f"Failed to delete {file_path}. Reason: {e}")
                    raise HTTPException(
                        status_code=500, detail=f"Failed to delete {file_path}. Reason: {str(e)}"
                    )
        

        if USE_S3:
            #Find all files for this user in the S3 bucket and delete them
            result = delete_all_with_prefix(os.path.join(user_s3_key, prefix))
            if result["errors"]:
                raise HTTPException(status_code=500, detail=result["errors"])

        return {"message": "Temporary files and S3 files with given prefix deleted successfully."}

    except Exception as e:
        logging.error(f"Error deleting file: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error deleting temporary files: {str(e)}")


#Below is some code left here that I have not determine the purpose of yet so am not going to delete

# # New endpoint for clearing only the temporary_files folder


# @router.delete("/scanner/displayrooms/clear-temp-files", response_model=dict)
# async def clear_temp_files():
#     """
#     Endpoint to delete all files in the temporary_files folder.
#     """
#     if not os.path.exists(TEMPORARY_FILES_PATH):
#         raise HTTPException(status_code=404, detail="Temporary files folder not found.")

#     try:
#         for filename in os.listdir(TEMPORARY_FILES_PATH):
#             file_path = os.path.join(TEMPORARY_FILES_PATH, filename)
#             if os.path.isfile(file_path) or os.path.islink(file_path):
#                 os.unlink(file_path)
#             elif os.path.isdir(file_path):
#                 shutil.rmtree(file_path)

#         return {"message": "Temporary files cleared successfully."}

#     except Exception as e:
#         logging.error(f"Error clearing temporary files: {str(e)}")
#         raise HTTPException(status_code=500, detail=f"Error clearing temporary files: {str(e)}")
    
