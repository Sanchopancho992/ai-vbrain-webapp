"""
Mock inference for local development without a GPU or trained models.

When ENVIRONMENT is set with INFERENCE_MODE=mock, the Celery predict tasks call
into this module instead of TensorFlow-Serving. The goal is NOT clinical
accuracy - it is to produce a plausible, viewable 3D volume that is:

  * the right shape/dtype so the rest of the pipeline (rotate/flip, NIfTI save,
    S3/local storage, polling, get-nifti, the viewer) runs unchanged, and
  * visibly modality-specific (each scan type looks a bit different, and shows a
    synthetic "lesion" blob) so the demo is convincing.

This module imports numpy/scipy ONLY - never TensorFlow or grpc - so mock mode
stays lightweight and immune to the TF/protobuf/grpcio version fragility.
"""

import numpy as np
from scipy import ndimage

# The models in this project operate on 256 x 256 x 64 volumes.
_VOL_SHAPE = (256, 256, 64)

# A per-modality "signature" so mock predictions don't all look identical:
# (gaussian smoothing sigma, contrast gamma, lesion centre as fractions of the
# volume, lesion radius in voxels, lesion intensity).
_MODALITY_SIGNATURE = {
    "T2":       (1.0, 0.8, (0.40, 0.55, 0.50), 18, 1.0),
    "PD":       (1.4, 1.0, (0.55, 0.45, 0.50), 14, 0.8),
    "FLAIR":    (0.8, 0.7, (0.45, 0.60, 0.45), 20, 1.2),
    "SWI":      (0.6, 1.3, (0.60, 0.50, 0.55), 12, 0.9),
    "ADC":      (1.6, 0.9, (0.50, 0.40, 0.50), 16, 0.7),
    "DWI":      (0.9, 1.1, (0.42, 0.58, 0.52), 15, 1.1),
    "MRASAG":   (0.7, 1.2, (0.50, 0.50, 0.50), 10, 1.0),
    "MRA":      (0.7, 1.2, (0.50, 0.50, 0.50), 10, 1.0),
}
_DEFAULT_SIGNATURE = (1.0, 1.0, (0.50, 0.50, 0.50), 15, 1.0)


def _normalize(vol: np.ndarray) -> np.ndarray:
    """Scale to [0, 1]; robust to a flat (all-equal) volume."""
    vol = vol.astype(np.float32)
    lo, hi = float(vol.min()), float(vol.max())
    if hi - lo < 1e-6:
        return np.zeros_like(vol)
    return (vol - lo) / (hi - lo)


def _gaussian_blob(shape, centre_frac, radius, intensity) -> np.ndarray:
    """A soft 3D gaussian 'lesion' used to make mock predictions look real."""
    zz, yy, xx = np.indices(shape).astype(np.float32)
    cz = centre_frac[0] * shape[0]
    cy = centre_frac[1] * shape[1]
    cx = centre_frac[2] * shape[2]
    d2 = (zz - cz) ** 2 + (yy - cy) ** 2 + (xx - cx) ** 2
    return intensity * np.exp(-d2 / (2.0 * radius ** 2)).astype(np.float32)


def _to_volume(image: np.ndarray) -> np.ndarray:
    """Squeeze an incoming (1,H,W,D[,1]) request tensor to a 3D volume."""
    vol = np.squeeze(np.asarray(image)).astype(np.float32)
    if vol.ndim != 3:
        # Fall back to a blank volume of the expected shape.
        vol = np.zeros(_VOL_SHAPE, dtype=np.float32)
    return vol


def mock_predict(image: np.ndarray, scan_type: str) -> np.ndarray:
    """
    Synthesize a modality prediction volume.

    Returns an array shaped (1, H, W, D) so callers can use ``result[0]`` exactly
    as they do with a real TensorFlow-Serving response.
    """
    sigma, gamma, centre, radius, intensity = _MODALITY_SIGNATURE.get(
        scan_type, _DEFAULT_SIGNATURE
    )
    vol = _to_volume(image)
    base = _normalize(vol)
    # Smooth + contrast-shift the input so the output correlates with the anatomy
    # but is clearly a different "modality".
    out = ndimage.gaussian_filter(base, sigma=sigma)
    out = np.power(np.clip(out, 0.0, 1.0), gamma)
    # Stamp a synthetic lesion so predictions look meaningful in the viewer.
    out = out + _gaussian_blob(out.shape, centre, radius, intensity)
    out = _normalize(out)
    return out[np.newaxis, ...].astype(np.float32)


def mock_latent_and_mra(image: np.ndarray) -> np.ndarray:
    """
    Mock for the MRA V3 path (which normally calls the MRA_LATENT TF model and
    then a local GPR ``mra_model``). Returns MRA_pred1 shaped (1, 256, 256, 64),
    matching the real code's reshape.
    """
    vol = _to_volume(image)
    base = _normalize(vol)
    # Emphasize bright tubular structures to mimic an angiographic look.
    bright = ndimage.gaussian_filter(base, sigma=0.6)
    bright = np.power(np.clip(bright, 0.0, 1.0), 1.6)
    vessels = _gaussian_blob(bright.shape, (0.5, 0.5, 0.5), 8, 1.0)
    out = _normalize(bright + vessels)
    return out.reshape((1, 256, 256, 64)).astype(np.float32)


def mock_vasculature_slice(slice_2d: np.ndarray) -> np.ndarray:
    """
    Mock for the MRA V2 per-slice vasculature model (normally the UB2 TF model).
    Returns a 2D probability-map slice, same as ``result[0, :, :, 0]`` in the
    real code (the caller then applies np.flipud).
    """
    s = _normalize(np.asarray(slice_2d, dtype=np.float32))
    # A simple edge/vesselness proxy: gradient magnitude, smoothed and normalized.
    gx = ndimage.sobel(s, axis=0, mode="nearest")
    gy = ndimage.sobel(s, axis=1, mode="nearest")
    mag = np.hypot(gx, gy)
    mag = ndimage.gaussian_filter(mag, sigma=1.0)
    return _normalize(mag).astype(np.float32)
