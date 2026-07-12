
import numpy as np
import nibabel as nib
from scipy import ndimage

# Constants
IMAGE_HEIGHT = 256
IMAGE_WIDTH = 256
IMG_SIZE = (IMAGE_HEIGHT, IMAGE_WIDTH)


def normalize(image):
    eps = 1e-8
    return (image - np.min(image)) / (np.max(image) - np.min(image) + eps)

def resize_slice(slice_2d, target_size=(256, 256)):
    """Resize 2D slice to the target size."""
    width_factor = target_size[0] / slice_2d.shape[0]
    height_factor = target_size[1] / slice_2d.shape[1]
    return ndimage.zoom(slice_2d, (width_factor, height_factor), order=3)

def extract_and_resize_all_slices(volume, target_size=(256, 256)):
    num_slices = volume.shape[-1]
    resized_slices = [resize_slice(volume[:, :, i], target_size) for i in range(num_slices)]
    return resized_slices










