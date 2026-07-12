"use client";

import { gunzipSync } from "fflate";
import { ensureCornerstone } from "./csInit";

// -----------------------------------------------------------------------------
// Turn a backend NIfTI into something Cornerstone's native NIfTI loader can use.
//
// Why we fetch the bytes ourselves instead of handing the backend URL straight
// to the loader:
//   1. Auth - the backend is cross-origin and guarded by a JWT httpOnly cookie.
//      The loader's internal fetch does NOT send credentials, so it would 401.
//      We fetch with `credentials: "include"` so the cookie is sent.
//   2. Gzip - the loader decides a file is gzipped by whether the URL pathname
//      ends in ".gz". Our endpoint (`.../get-nifti?file_type=T2`) serves
//      gzipped bytes from a path that does NOT end in ".gz", so the loader would
//      mis-parse it. We gunzip here and give the loader a plain `blob:` URL
//      (whose pathname is a UUID, so it's correctly treated as uncompressed).
// -----------------------------------------------------------------------------

export interface NiftiVolumeSource {
  /** `nifti:<blobUrl>` - pass to volumeLoader.createAndCacheVolume. */
  volumeId: string;
  /** Image ids + metadata produced by the loader. */
  imageIds: string[];
  /** The object URL backing the volume; revoke when the viewer unmounts. */
  blobUrl: string;
  /** Convenience teardown: revoke the blob URL. */
  revoke: () => void;
}

function apiBase(): string {
  const d = process.env.NEXT_PUBLIC_DOMAIN || "http://localhost:8000/";
  return d.endsWith("/") ? d : d + "/";
}

/** Build the get-nifti URL for a given file type (e.g. "T1", "T2", "GTADCProc"). */
export function getNiftiUrl(fileType: string): string {
  return `${apiBase()}api/scanner/displayrooms/get-nifti?file_type=${encodeURIComponent(
    fileType
  )}`;
}

/**
 * Fetch a NIfTI from any URL, decompress if needed, and prepare a Cornerstone
 * volume id + image ids from the raw bytes via an in-memory blob URL.
 */
export async function fetchNiftiVolumeSourceFromUrl(
  url: string,
  opts?: { signal?: AbortSignal; credentials?: RequestCredentials }
): Promise<NiftiVolumeSource> {
  const res = await fetch(url, {
    credentials: opts?.credentials ?? "same-origin",
    signal: opts?.signal,
  });
  if (!res.ok) {
    throw new Error(`nifti fetch failed: HTTP ${res.status}`);
  }

  let bytes = new Uint8Array(await res.arrayBuffer());
  // Gunzip if these are gzip bytes (magic 0x1f 0x8b). NIfTI headers start with
  // the int32 348, so a real .nii never starts with 0x1f8b.
  if (bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    bytes = gunzipSync(bytes);
  }

  const blob = new Blob([bytes], { type: "application/octet-stream" });
  const blobUrl = URL.createObjectURL(blob);

  try {
    const { nifti } = await ensureCornerstone();
    const imageIds: string[] = await nifti.createNiftiImageIdsAndCacheMetadata({
      url: blobUrl,
    });
    const volumeId = "nifti:" + blobUrl;
    return {
      volumeId,
      imageIds,
      blobUrl,
      revoke: () => URL.revokeObjectURL(blobUrl),
    };
  } catch (err) {
    // Don't leak the blob if metadata parsing fails.
    URL.revokeObjectURL(blobUrl);
    throw err;
  }
}

/**
 * Fetch a NIfTI volume for `fileType` from the backend (with the JWT cookie),
 * decompress if needed, and prepare a Cornerstone volume id + image ids.
 *
 * Throws on non-2xx (e.g. 404 when the prediction/scan doesn't exist yet). The
 * caller is responsible for calling `revoke()` on unmount / before reloading.
 */
export async function fetchNiftiVolumeSource(
  fileType: string,
  opts?: { signal?: AbortSignal }
): Promise<NiftiVolumeSource> {
  try {
    return await fetchNiftiVolumeSourceFromUrl(getNiftiUrl(fileType), {
      credentials: "include",
      signal: opts?.signal,
    });
  } catch (err: any) {
    // Normalize the message so callers can detect "not there yet" (404).
    throw new Error(String(err?.message || err).replace("nifti fetch", `get-nifti (${fileType})`));
  }
}
