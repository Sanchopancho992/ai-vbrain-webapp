import os
import nibabel as nib
from scipy import ndimage
import ants
from scipy.ndimage import zoom, gaussian_filter, rotate
from matplotlib import cm
import cv2
import numpy as np
from PIL import Image, ImageEnhance
from skimage import filters
from skimage.transform import resize
import bm3d
from skimage.filters import frangi
from dipy.io.image import load_nifti, save_nifti
from dipy.align import affine_registration, center_of_mass
from nipype.interfaces.fsl import BET
import tempfile
import logging


path = "app/static/templates/tem/TEMPLATE-M828.nii.gz"
img_ants1 = ants.image_read(path)




def preprocess_3d_volume(volume, target_shape=None):
    volume = np.asarray(volume, dtype=np.float32)
    # Store original shape and handle channel dimension
    original_shape = volume.shape
    if volume.ndim == 4 and volume.shape[-1] == 1:
        volume = volume.squeeze(axis=-1)
    # Percentile-based normalization
    p1, p99 = np.percentile(volume, [1, 99])
    volume = np.clip(volume, p1, p99)
    volume = (volume - p1) / (p99 - p1 + 1e-8)
    # BM3D Denoising (requires 3D input)
    denoised_volume = bm3d.bm3d(volume, sigma_psd=0.01)
    # Post-denoising normalization
    denoised_min = np.min(denoised_volume)
    denoised_max = np.max(denoised_volume)
    denoised_volume = (denoised_volume - denoised_min) / (denoised_max - denoised_min + 1e-8)
    # Enhanced 3D sharpening with channel handling
    sharpened_volume = np.empty_like(denoised_volume)
    for i in range(denoised_volume.shape[2]):
        sharpened_slice = filters.unsharp_mask(
            denoised_volume[:, :, i], 
            radius=2,
            amount=2.5,
            preserve_range=False
        )
        sharpened_volume[:, :, i] = sharpened_slice
    
    # Super-resolution handling
    if target_shape is not None:
        resized_volume = resize(
            sharpened_volume,
            target_shape,
            mode='reflect',
            anti_aliasing=True
        )
    else:
        resized_volume = sharpened_volume
    
    # Restore channel dimension if original had it
    if len(original_shape) == 4 and original_shape[-1] == 1:
        resized_volume = resized_volume[..., np.newaxis]
    return resized_volume

#function to resize slices to 256x256 (DD)
def resize_slice(slice_2d, target_size = (256, 256)):
    return resize(slice_2d, target_size, anti_aliasing=True)

#function to enhance vessels using frangi + adaptive thresholding
def enhance_vessel(image):
    image = normalize(image)
    # Denoise with bilateral filter (works slice-wise for 3D)
    if image.ndim == 3:
        denoised_img = np.zeros_like(image)
        for i in range(image.shape[0]):
            denoised_img[i] = cv2.bilateralFilter((image[i] * 255).astype(np.uint8), d=9, sigmaColor=75, sigmaSpace=75)
    else:
        denoised_img = cv2.bilateralFilter((image * 255).astype(np.uint8), d=9, sigmaColor=75, sigmaSpace=75)
    # CLAHE contrast enhancement (slice-wise for 3D)
    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    if image.ndim == 3:
        enhanced_image = np.zeros_like(denoised_img)
        for i in range(denoised_img.shape[0]):
            enhanced_image[i] = clahe.apply(denoised_img[i])
    else:
        enhanced_image = clahe.apply(denoised_img)
    # Frangi vesselness filter
    vessel_frangi = frangi(enhanced_image.astype(np.float32) / 255.0, sigmas=[1, 2, 3, 4], beta=10.1, gamma=0.00005)
    vessel_frangi = 1 - vessel_frangi
    vessel_frangi = normalize(vessel_frangi)
    return vessel_frangi


def adjust_brightness_3d(image_3d, factor):

    # Ensure the input is a 3D image
    if image_3d.ndim != 3:
        raise ValueError("Input image must be a 3D array (depth, height, width).")
    # Initialize an empty array for the adjusted image
    adjusted_image = np.zeros_like(image_3d)
    # Apply brightness adjustment to each slice of the 3D image
    for i in range(image_3d.shape[0]):  # Iterate over depth slices
        # Ensure the current slice is in uint8 format
        slice_image = image_3d[i]
        if slice_image.dtype != np.uint8:
            # Normalize to [0, 255] range for uint8
            slice_image = ((slice_image - np.min(slice_image)) / 
                           (np.max(slice_image) - np.min(slice_image)) * 255).astype(np.uint8)
        # Convert the current slice to a PIL image
        pil_image = Image.fromarray(slice_image)
        # Create a brightness enhancer
        enhancer = ImageEnhance.Brightness(pil_image)
        # Enhance the brightness 
        adjusted_slice = enhancer.enhance(factor)
        # Convert back to NumPy array and store in adjusted_image
        adjusted_image[i] = np.array(adjusted_slice)
    return adjusted_image


def adjust_contrast_3d(image_3d, factor):
    # Ensure the input is a 3D image
    if image_3d.ndim != 3:
        raise ValueError("Input image must be a 3D array (depth, height, width).")
    # Initialize an empty array for the adjusted image
    adjusted_image = np.zeros_like(image_3d)
    # Apply contrast adjustment to each slice of the 3D image
    for i in range(image_3d.shape[0]):  # Iterate over depth slices
        # Ensure the current slice is in uint8 format
        slice_image = image_3d[i]
        if slice_image.dtype != np.uint8:
            slice_image = ((slice_image - np.min(slice_image)) / (np.max(slice_image) - np.min(slice_image)) * 255).astype(np.uint8)
        # Convert the current slice to a PIL image
        pil_image = Image.fromarray(slice_image)
        # Create a contrast enhancer
        enhancer = ImageEnhance.Contrast(pil_image)
        # Enhance the contrast
        adjusted_image[i] = np.array(enhancer.enhance(factor))
    return adjusted_image


def sharpen_3d_image(image_3d):
    """
    Sharpen a 3D MRI image (volumetric image) using a convolutional kernel.
    Parameters:
    - image_3d: NumPy array of shape (depth, height, width) representing the 3D image.
    Returns:
    - sharpened_image: NumPy array of the same shape with enhanced clarity.
    """
    # Define a sharpening kernel
    kernel = np.array([[-1, -1, -1],
                       [-1,  9, -1],
                       [-1, -1, -1]])

    # Initialize an empty array for the sharpened image
    sharpened_image = np.zeros_like(image_3d)
    # Apply the sharpening filter to each slice of the 3D image
    for i in range(image_3d.shape[0]):  # Iterate over depth slices
        sharpened_image[i] = cv2.filter2D(image_3d[i], -1, kernel)
    return sharpened_image


def apply_filters(magnitude_image, sigma=1, threshold=0.5):
    # Apply Gaussian filter for smoothing
    smoothed_image = gaussian_filter(magnitude_image, sigma=sigma)
    # Thresholding to isolate the substantia nigra
    filtered_image = smoothed_image > threshold
    return filtered_image


def adjust_contrast(image, min_val = 0, max_val = 255):
    normalized_image = (image-np.min(image)) / (np.max(image) - np.min(image))
    adjusted_image = normalized_image * (max_val - min_val) + min_val
    return adjusted_image.astype(np.uint8)

def enhance_lesion(mri_iamge, sigma = 1.0):
    smoothed_image = gaussian_filter(mri_iamge, sigma=sigma)
    enhanced_image = mri_iamge - smoothed_image
    return enhanced_image

def increase_resolution(image):
    scale_factor = (1.5, 1.5, 1.5)
    high_res_image = zoom(image, scale_factor, order = 3)
    return high_res_image

def apply_colormap(image, colormap='gray'):
    # Apply the colormap
    colored_image = cm.get_cmap(colormap)(image)  # Apply the colormap
    return colored_image

def dive2(brain_vol):
    gm_min = ((np.max(brain_vol)) / 50) * 18
    gm_max = ((np.max(brain_vol)) / 50) * 24
    brain_mask1 = np.where(brain_vol > gm_min, 1, 0)
    brain_mask2 = np.where(brain_vol < gm_max, 1, 0)
    brain_mask = brain_mask1 + brain_mask2
    brain_mask = np.where(brain_mask == 2,1, 0)
    return brain_mask



def flip_5d_image(image_5d):
    # Flip the image along the specified axis (typically the width)
    flipped_image = image_5d[..., ::-1]
    return flipped_image

def rotate_3d_image(image_3d, angle, axes=(1, 0), reshape=True):
    
    # Rotate the image
    rotated_image = rotate(image_3d, angle, axes=axes, reshape=reshape, order=1)

    return rotated_image


def crop_to_central_region(image: np.ndarray, crop_size: tuple):
    # Validate input dimensions
    if len(image.shape) != 3:
        raise ValueError("Input image must be a 3D array.")
    
    if len(crop_size) != 3:
        raise ValueError("Crop size must be a tuple of three dimensions (depth, height, width).")
    
    # Get the dimensions of the image
    depth, height, width = image.shape
    crop_depth, crop_height, crop_width = crop_size
    
    # Calculate starting indices for cropping
    start_depth = (depth - crop_depth) // 2
    start_height = (height - crop_height) // 2
    start_width = (width - crop_width) // 2
    
    # Ensure the crop does not exceed image boundaries
    if (start_depth < 0 or start_height < 0 or start_width < 0 or 
        start_depth + crop_depth > depth or 
        start_height + crop_height > height or 
        start_width + crop_width > width):
        raise ValueError("Crop size exceeds image dimensions.")
    
    # Perform the cropping
    cropped_image = image[start_depth:start_depth + crop_depth,
                          start_height:start_height + crop_height,
                          start_width:start_width + crop_width]
    return cropped_image



def resize_volume(img):
    desired_depth = 64
    desired_width = 256  # Changed to 128
    desired_height = 256  # Changed to 128
    current_depth = img.shape[-1]
    current_width = img.shape[0]
    current_height = img.shape[1]

    depth = current_depth / desired_depth
    width = current_width / desired_width
    height = current_height / desired_height

    depth_factor = 1 / depth
    width_factor = 1 / width
    height_factor = 1 / height

    img = ndimage.rotate(img, 90, reshape=False)
    img = ndimage.zoom(img, (width_factor, height_factor, depth_factor), order=1)
    return img


def normalize(volume):
    volume = (volume - np.min(volume)) / (np.max(volume) - np.min(volume))
    volume = volume.astype("float32")
    return volume

def adjust_contrast(volume, min_val = 0, max_val = 255):
    volume = (volume - np.min(volume)) / (np.max(volume) - np.min(volume))
    volume = volume * (max_val - min_val) + min_val 
    return volume.astype(np.uint8)

def enhance_lesion(mri_iamge, sigma = 1.0):
    smoothed_image = gaussian_filter(mri_iamge, sigma=sigma)
    enhanced_image = mri_iamge - smoothed_image
    return enhanced_image




def skull_strip_mra(MRA_pred):
    # --- Step 1: Convert numpy array to ANTs image for processing ---
    img_ants = ants.from_numpy(MRA_pred.astype('float32'))
    # --- Step 2: Save to temporary NIfTI file for BET ---
    with tempfile.NamedTemporaryFile(suffix='.nii.gz') as temp_input, \
         tempfile.NamedTemporaryFile(suffix='.nii.gz') as temp_output:
        # Save the numpy array as a NIfTI file
        nib.save(nib.Nifti1Image(MRA_pred, np.eye(4)), temp_input.name)
        # --- Step 3: Run BET skull stripping ---
        bet = BET()
        bet.inputs.in_file = temp_input.name
        bet.inputs.out_file = temp_output.name
        bet.inputs.frac = 0.6  # Fractional intensity threshold (0-1)
        bet.inputs.robust = True  # Robust brain center estimation
        bet.run()
        # --- Step 4: Load the brain mask ---
        bet_img = nib.load(temp_output.name)
        mask = bet_img.get_fdata() > 0  # Create binary mask
    # --- Step 5: Apply the mask to the original data ---
    MRA_pred_masked = MRA_pred * mask
    return MRA_pred_masked

# Fetch template once at module level
#TEMPLATE = datasets.fetch_icbm152_2009()['t1']#fetch_icbm152_2009()['t2']  # Use T1 template for T1 images


def register_to_template(t1_file_path: str) -> np.ndarray:
    """
    Register a T1 image to a fixed template and return as NumPy array
    
    Args:
        t1_file_path: Path to the T1 image file
    
    Returns:
        Registered image as NumPy array
    """
    # Load template
    template_data, template_affine = load_nifti(path)
    
    # Load moving image (T1)
    moving_data, moving_affine = load_nifti(t1_file_path)
    
    # Perform registration with full pipeline
    result = affine_registration(
        moving=moving_data,
        static=template_data,
        moving_affine=moving_affine,
        static_affine=template_affine,
        nbins=32,
        metric='MI',
        pipeline=["center_of_mass", "rigid"],
        level_iters=[10000, 1000, 100],
        sigmas=[4.0, 2.0, 1.0],
        factors=[4, 2, 1],
        ret_metric=False  # Set to False to get only 2 return values
    )
    
    # Unpack results based on return type
    if isinstance(result, tuple) and len(result) == 3:
        xformed_img, reg_affine, _ = result  # Ignore metric value
    else:
        xformed_img, reg_affine = result
        
    return xformed_img


def preprocess_3d_volume(volume, target_shape=None):
    """
    Preprocess a 3D volume:
    1. Normalize the volume to [0, 1].
    2. Apply BM3D denoising.
    3. Sharpen the image to enhance details.
    4. Optionally, apply super-resolution to improve spatial resolution.

    Args:
        volume (numpy.ndarray): Input 3D volume.
        target_shape (tuple, optional): Target shape for super-resolution. If None, no resizing is applied.

    Returns:
        numpy.ndarray: Preprocessed 3D volume.
    """
    # Ensure the input is a numpy array
    volume = np.asarray(volume, dtype=np.float32)
    
    # Normalize the volume to the range [0, 1]
    volume = (volume - np.min(volume)) / (np.max(volume) - np.min(volume) + 1e-8)
    
    # Apply BM3D denoising
    denoised_volume = bm3d.bm3d(volume, sigma_psd=0.01)
    
    # Sharpen the denoised volume
    # Apply an unsharp mask on each slice to enhance edges
    sharpened_volume = np.empty_like(denoised_volume)
    for i in range(denoised_volume.shape[2]):
        sharpened_volume[:, :, i] = filters.unsharp_mask(denoised_volume[:, :, i], radius=1, amount=1.5)
    
    # Apply super-resolution if target_shape is provided
    if target_shape is not None:
        resized_volume = resize(
            sharpened_volume,
            target_shape,
            mode='reflect',
            anti_aliasing=True
        )
    else:
        resized_volume = sharpened_volume

    return resized_volume

def match_histogram(source, reference):
    source_flat = source.flatten()
    reference_flat = reference.flatten()
    matched = np.interp(source_flat, np.sort(source_flat), np.sort(reference_flat))
    return matched.reshape(source.shape)

def simulate_mfv(mra_data):
    """Simulate MFV data from MRA data. This is a placeholder function."""
    # This is a very simplified simulation and does not provide real MFV values.
    # In practice, you would use phase contrast MRI to get actual velocity data.
    simulated_mfv = np.gradient(mra_data, axis=0)  # Take gradient as a proxy for flow
    return simulated_mfv

def generate_mip(data, axis=0):
    """Generate a 2D Maximum Intensity Projection (MIP) from 3D data."""
    return np.max(data, axis=axis)
#MRA_PRED1 input is a normalised MRA prediction with shape (1, 256, 256, 64). Output is segmented vasculature volume with same shape.
def basic_vasculature_segmentation(MRA_pred1):
    MRA_pred1 =np.squeeze(MRA_pred1)
    MRA_pred_vesssel = frangi(MRA_pred1, sigmas=range(1, 4, 1), black_ridges=False)
    MRA_pred_mask = MRA_pred_vesssel > 0.02  # Adjust threshold as needed
    MRA_pred = MRA_pred1 *  MRA_pred_mask
    MRA_pred =np.expand_dims(MRA_pred, axis=0)
    return MRA_pred

#---------THIS IS FOR FULL LOADING FOR UN_PROCESSESD IMAGES. Not used anymore now that processing can be done separately in the process_scan celery task--------- 
# def load_imageM(path: str):
#     image = ants.image_read(path)
#     transformation = ants.registration(fixed=img_ants1, moving=image, type_of_transform='SyN', verbose=False)
#     image2 = transformation["warpedmovout"]
#     image = ants.n4_bias_field_correction(image2)
#     image = ants.resample_image(image, (2.0, 2.0, 2.0), False,1)
#     image = image.numpy()
#     image2 = resize_volume(image)
#     image2 = np.expand_dims(image2, axis=3) 
#     image2 = normalize(image2)
#     return image2

#Also see the process-scan worker_task,  this is what runs to process the files after upload. After this has been ran, the following load_imageM below can be used.

#---------THIS IS FOR QUICK LOADING AFTER AN IMAGE HAS BEEN PRE_PROCESSED --------- 
def load_imageM(path: str):
    image = nib.load(path).get_fdata()
    image2 = resize_volume(image)
    image2 = np.expand_dims(image2, axis=3) 
    image2 = normalize(image2)
    return image2

#---------THIS IS  TO BE WORKED ON IN FUTURE--------- 
# def load_imageM(path: str):
#     image =register_to_template(path)
#     image2 = resize_volume(image)
#     image2 = np.expand_dims(image2, axis=3) 
#     image2 = normalize(image2)
#     return image2