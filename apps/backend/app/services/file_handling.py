from ..config import ENVIRONMENT, TEMPORARY_FILES_PATH, USE_S3
import os
import nibabel as nib
from pathlib import Path
import logging
from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from PIL import Image, ImageEnhance
import numpy as np
import tempfile
import os
import boto3
from botocore.exceptions import ClientError, BotoCoreError
from typing import List, Dict
import io

"""
This file deals with file handling utility functions, particularly relating to fetching and uploading files to S3 remote storage.
"""

if USE_S3:
    from ..config import S3_BUCKET_NAME



def download_from_s3_to_local(local_path):
    """
    Downloads a file from S3 to the given local path.
    local_path: Full local path (e.g., app/static/temporary_files/development/user-files/userID/filename.nii)
    """
    s3 = boto3.client('s3')
    try:
        s3_key = get_S3_key_from_local_user_directory(local_path)

        # Ensure parent directories exist
        os.makedirs(os.path.dirname(local_path), exist_ok=True)

        # Download file from S3
        s3.download_file(S3_BUCKET_NAME, s3_key, local_path)
        print(f"Downloaded {s3_key} from S3 bucket '{S3_BUCKET_NAME}' to '{local_path}'")
        return True

    except ClientError as e:
        print(f"AWS ClientError: {e}")
    except Exception as e:
        print(f"Error downloading file: {e}")
    return False

def upload_to_s3(local_path, s3_key):
    """
    Uploads the file in local storage at local_path to the directory s3_key in S3.
    """
    s3 = boto3.client('s3')
    try:
        
        # Check if local file exists
        if not os.path.isfile(local_path):
            raise FileNotFoundError(f"Local file not found: {local_path}")

        # Upload file to S3
        s3.upload_file(local_path, S3_BUCKET_NAME, s3_key)
        print(f"Uploaded {local_path} to S3 bucket '{S3_BUCKET_NAME}' as '{s3_key}'")
        return True

    except ClientError as e:
        print(f"AWS ClientError: {e}")
    except Exception as e:
        print(f"Error uploading file to S3: {e}")
    return False



def upload_local_to_s3(local_path):
    """
    Uploads a file from the given local path to S3, then deletes the local file.
    local_path: Full local path (e.g., app/static/temporary_files/development/user-files/userID/filename.nii)
    """
    s3_key = get_S3_key_from_local_user_directory(local_path)

    return upload_to_s3(local_path, s3_key)

def upload_local_to_s3_and_delete(local_path):
    upload_local_to_s3(local_path)
    # Delete local file
    os.remove(local_path)
    print(f"Deleted local file: {local_path}")


        
def get_user_folder(userID):
     """Get the path to this users files, relative to the base file storage for the application e.g. TEMPORARY_FILES_DIR or S3 bucket"""
     return os.path.join(ENVIRONMENT,"user_files", str(userID))

def get_local_user_directory(user_folder):
     """Get the path to this users files, relative to the local docker container storage"""
     return os.path.join(TEMPORARY_FILES_PATH, user_folder)

def get_S3_key_from_local_user_directory(local_user_directory):
    #Inverse function of get local_user_directory
    split_token = TEMPORARY_FILES_PATH + os.sep
    if split_token not in local_user_directory:
        raise ValueError(f"TEMPORARY_FILES_PATH not found in path: {local_user_directory}")

    # Get the S3 key (everything after TEMPORARY_FILES)
    s3_key = local_user_directory.split(split_token, 1)[1]
    return s3_key




def stream_file_from_s3(key):
    s3 = boto3.client('s3')
    s3_obj = s3.get_object(Bucket=S3_BUCKET_NAME, Key=key)
    # s3_obj['Body'] is a streaming file-like object
    return s3_obj['Body']


def serve_file(file_path):

    """Takes in a local file path and streams it back to the frontend, 
    either by converting to S3 file path and streaming or streaming from local"""

    if USE_S3:
        # Stream directly from S3
        s3_key = get_S3_key_from_local_user_directory(file_path)
        s3_stream = stream_file_from_s3(s3_key)
        return StreamingResponse(
            s3_stream,
            media_type="application/octet-stream",
            headers={
                "Content-Disposition": f'attachment; filename="{os.path.basename(file_path)}"'
            },
        )
    else:
        # Stream from local disk
        file_handle = open(file_path, "rb")
        return StreamingResponse(
            file_handle,
            media_type="application/octet-stream",
            headers={
                "Content-Disposition": f'attachment; filename="{os.path.basename(file_path)}"'
            },
        )
    
def get_signed_url(key, expires = 3600):
    """
    Generates a presigned URL for the file at the given key (directory) in S3.
    This URL can be used to access and download the file, until the link expires (in "expires" seconds)
    """
    s3 = boto3.client("s3")
    signed_url = s3.generate_presigned_url(
        'get_object',
        Params={'Bucket': S3_BUCKET_NAME, 'Key': key},
        ExpiresIn=expires # 1 hour
    )
    # logging.info(f"Signed url {signed_url}")
    return signed_url

def s3_file_exists(key):
    """
    Checks if a file exists in an S3 bucket with the given key.

    Args:
        bucket_name (str): Name of the S3 bucket.
        key (str): Key (path) of the file in the bucket.

    Returns:
        bool: True if the file exists, False otherwise.
    """
    s3 = boto3.client('s3')
    try:
        s3.head_object(Bucket=S3_BUCKET_NAME, Key=key)
        return True
    except ClientError as e:
        if e.response['Error']['Code'] == '404':
            return False
        else:
            raise  # Re-raise unexpected errors


def get_userID(token):
     return token.user_id

def list_s3_files_nifti(prefix, extension_filter=('.nii', '.nii.gz')):
    """
    Lists all files in an S3 bucket under a given prefix that match the given extensions.
    
    Args:
        prefix (str): The S3 prefix ("directory") to search in, e.g., 'user-files/userID/'.
        extension_filter (tuple): Extensions to include (default: ('.nii', '.nii.gz')).
        
    Returns:
        List[str]: List of matching S3 keys.
    """
    s3 = boto3.client('s3')
    paginator = s3.get_paginator('list_objects_v2')
    files = []
    try:
        for page in paginator.paginate(Bucket=S3_BUCKET_NAME, Prefix=prefix):
            for obj in page.get('Contents', []):
                key = obj['Key']
                if key.endswith(extension_filter):
                    files.append(key)
        return files
    except Exception as e:
        print(f"Error listing files in S3: {e}")
        return []

async def upload_to_s3_direct(data, s3_key):
    """
    Uploads file-like object 'data' directly to S3 at 's3_key'.
    """
    s3 = boto3.client('s3')
    await data.seek(0)
    # FastAPI's UploadFile exposes .file, which is a file-like object
    s3.upload_fileobj(data.file, S3_BUCKET_NAME, s3_key)

def find_nifti_file(prefix: str, userID: str) -> str:
    """Find the first NIfTI file in the local temporary directory with the given prefix."""

    path = get_local_user_directory(get_user_folder(userID))
    logging.info(f"Searching for file with prefix {prefix} in {path}")
    files = list(Path(path).glob(f"{prefix}*.nii*"))

    if not files:
        raise HTTPException(
            status_code=404, detail=f"No NIfTI file found with prefix {prefix}")
    return str(files[0])

def download_s3_to_tempfile( s3_key, suffix=""):
    """
    Downloads an S3 object to a temporary file.
    
    Args:
        bucket_name (str): Name of the S3 bucket.
        s3_key (str): Key of the file in S3.
        suffix (str): Optional file extension (e.g., '.nii.gz').
    
    Returns:
        tempfile.NamedTemporaryFile: Opened temporary file (in 'rb' mode).
    """
    s3 = boto3.client('s3')

    try:

        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as mra_temp:
            temp_path = mra_temp.name
            s3.download_file(S3_BUCKET_NAME, s3_key, temp_path)
        return temp_path
    except Exception as e:
        raise RuntimeError(f"Failed to download S3 file: {e}")

def clean_up_temp_file(file_path):
    #close the temp file
    with open(file_path, 'r') as f:
        pass 
    #delete the file
    os.unlink(file_path)
    
def read_nifti_file(filepath: str) -> np.ndarray:
    """Read a NIfTI file using nibabel."""
    scan = nib.load(filepath)
    return scan.get_fdata()

def save_slice_as_png(slice_2d, filename: str, userID):
    """Save a 2D slice as a PNG image."""
    slice_image = Image.fromarray((slice_2d * 255).astype(np.uint8))
    slice_image = slice_image.convert("L")  # Convert to grayscale
    slice_image = ImageEnhance.Contrast(slice_image).enhance(2.0)
    slice_image = ImageEnhance.Brightness(slice_image).enhance(1.2)


    if USE_S3:
        #Find the slices folder for the given user
        s3_folder_key = os.path.join(get_user_folder(userID), "slices")

        #Create a filename key
        file_key = os.path.join(s3_folder_key, filename)
        content_type ="image/png"

        #Create a buffer for the bytes of the image, which we will then upload as a file object up to S3
        buffer = io.BytesIO()
        fmt = content_type.split("/")[-1].upper()
        slice_image.save(buffer, format=fmt)
        buffer.seek(0)

        s3 = boto3.client("s3")
        s3.upload_fileobj(
            Fileobj=buffer,
            Bucket=S3_BUCKET_NAME,
            Key=file_key,
            ExtraArgs={"ContentType": content_type}
        )

        return file_key
    else:
        path = os.path.join(get_local_user_directory(get_user_folder(userID)), "slices")
        if not os.path.exists(path):
            os.makedirs(path)

        file_path = os.path.join(path, filename)
        slice_image.save(file_path)
        return file_path

def push_numpy_to_S3_as_Nifti(s3_key, numpy_array):
    s3 = boto3.client('s3')
    with tempfile.NamedTemporaryFile(suffix=".nii.gz", delete=False) as tmp:
        nib.save(nib.Nifti1Image(numpy_array, np.eye(4)), tmp.name)
        tmp.flush()
        tmp_path = tmp.name
    s3.upload_file(tmp_path, S3_BUCKET_NAME, s3_key)
    os.unlink(tmp_path)

def get_user_nifti_files(userID):
    # Check if the user file directory exists
    s3_key = get_user_folder(userID)
    path = get_local_user_directory(s3_key)

    if not USE_S3:
        if not os.path.exists(path):
            logging.error("No files found in the directory")
            raise HTTPException(status_code=404, detail="No files found in the directory")

        # List all files in the directory
        files = os.listdir(path)
        logging.info(f"Files found in directory: {files}")

  
    else:
        files = list_s3_files_nifti(s3_key)
        if files == []:
            logging.error("No files found in the S3 directory")
            raise HTTPException(status_code=404, detail="No files found in the directory")

        #Remove the leading S3_key to get just the file names:
        for i in range (0, len(files)):
            files[i] =  files[i].split(s3_key, 1)[1][1:]

        logging.info(f"Files found in S3 directory: {files}")
    
    return files

def make_user_nifti_dict(files):
    # Filter for NIfTI files and create a dictionary mapping prefixes to file names
    nifti_files = {
        file.split("_")[0].upper(): file
        for file in files
        if file.endswith(".nii.gz") or file.endswith(".nii")
    }

    logging.info(f"Available NIfTI files: {nifti_files}")

    return nifti_files



# def save_mrasag_slices_as_png(nifti_file: str, output_folder: str):
#     """
#     ARCHIVED FUNCTION - not actively being used and likely out of date.
#     Convert a 3D NIfTI file into 2D PNG slices and save them.

#     Args:
#         nifti_file (str): Path to the NIfTI file.
#         output_folder (str): Folder where the PNG slices will be saved.
#     """
#     # Load the NIfTI file
#     nifti_data = nib.load(nifti_file).get_fdata()

#     # Normalize the slices
#     normalized_slices = (nifti_data - np.min(nifti_data)) / (
#         np.max(nifti_data) - np.min(nifti_data)
#     )

#     # Create output folder if it doesn't exist
#     os.makedirs(output_folder, exist_ok=True)

#     # Save each slice as PNG
#     for idx in range(normalized_slices.shape[2]):
#         slice_2d = normalized_slices[:, :, idx]
#         filename = os.path.join(output_folder, f"mrasag_slice_{idx}.png")
#         save_slice_as_png(slice_2d, filename)

#     logging.info(f"Saved MRASAG slices as PNG to {output_folder}.")

def get_s3_files_in_directory(prefix):
    """
    Get the names of all files in an S3 directory "prefix"
    """

    s3_client = boto3.client("s3")
    paginator = s3_client.get_paginator("list_objects_v2")
    keys: List[str] = []

    # 1. Collect all keys
    for page in paginator.paginate(Bucket=S3_BUCKET_NAME, Prefix=prefix):
        for obj in page.get("Contents", []):
            keys.append(obj["Key"])
    return keys

def delete_all_with_prefix(prefix: str) -> List[Dict]:
    """
    Deletes all S3 objects in the given bucket that start with the specified prefix.
    Returns a dict with info about the deletion.
    """
    s3 = boto3.client('s3')
    paginator = s3.get_paginator('list_objects_v2')
    deleted = []
    errors = []

    try:
        for page in paginator.paginate(Bucket=S3_BUCKET_NAME, Prefix=prefix):
            # If no objects found, break
            if 'Contents' not in page:
                break

            # S3 can delete up to 1000 objects per request
            objects_to_delete = [{'Key': obj['Key']} for obj in page['Contents']]
            response = s3.delete_objects(
                Bucket=S3_BUCKET_NAME,
                Delete={'Objects': objects_to_delete}
            )
            deleted.extend([d['Key'] for d in response.get('Deleted', [])])
            errors.extend([e for e in response.get('Errors', [])])

        return {
            "deleted": deleted,
            "errors": errors
        }

    except (BotoCoreError, ClientError) as e:
        return {
            "deleted": deleted,
            "errors": errors + [str(e)]
        }