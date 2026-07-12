# The NIfTI Viewer (Cornerstone3D)

The medical-image viewer is the polished replacement for the old Papaya viewer.
It uses **Cornerstone3D** and loads NIfTI files **natively** (no DICOM conversion).

## Files

```
apps/frontend/src/lib/cornerstone/
  csInit.ts        Singleton init of core + tools + the NIfTI loader (browser-only).
  niftiSource.ts   Fetch NIfTI bytes -> gunzip -> blob URL -> Cornerstone volumeId + imageIds.
  toolGroup.ts     Standard tool group (WindowLevel / Pan / Zoom / StackScroll / Length / ROI / Angle).
  polysegStub.js   Empty stub swapped in for @icr/polyseg-wasm at build time.
apps/frontend/src/components/viewer/
  NiftiViewer.tsx        The reusable tri-planar (or single-axial) MPR viewer. Owns full lifecycle.
  CompareViewer.tsx      Prediction vs ground-truth, side by side.
  ShowAllGrid.tsx        Responsive grid of single-plane viewers, one per modality.
  NiftiViewerCompat.tsx  Drop-in adapter with the OLD Papaya props (imageUrl/containerId/...).
```

## How loading works (and why)

`@cornerstonejs/nifti-volume-loader` can fetch a URL itself, but two things break
our stack if you hand it the backend URL directly:

1. **Auth.** The backend is cross-origin and guarded by a JWT httpOnly cookie. The
   loader's internal `fetch` does not send credentials, so it 401s. The cookie is
   httpOnly, so JS can't add an `Authorization` header either.
2. **Gzip detection.** The loader decides a file is gzipped by whether the URL
   pathname ends in `.gz`. Our endpoint is `.../get-nifti?file_type=T2` (no `.gz`
   suffix) but serves gzipped bytes, so the loader mis-parses.

So `niftiSource.ts` does it the robust way:
`fetch(url, { credentials: "include" })` -> gunzip in-browser with `fflate` if the
bytes are gzip -> `URL.createObjectURL(new Blob([raw]))` -> hand that `blob:` URL
to `createNiftiImageIdsAndCacheMetadata({ url: blobUrl })`. A blob URL has no
`.gz` in its path, so the loader treats it as uncompressed (correct, since we
already decompressed). The canonical Cornerstone call sequence:

```ts
imageLoader.registerImageLoader("nifti", cornerstoneNiftiImageLoader);   // once
const imageIds = await createNiftiImageIdsAndCacheMetadata({ url: blobUrl });
const volumeId = "nifti:" + blobUrl;
const volume = await volumeLoader.createAndCacheVolume(volumeId, { imageIds });
volume.load();
setVolumesForViewports(engine, [{ volumeId }], viewportIds);
```

## Teardown (the Papaya bug this fixes)

Papaya leaked GPU contexts and blob URLs on every re-render. `NiftiViewer`'s
effect cleanup does all of: `renderingEngine.destroy()`, purge the volume from
`cache.removeVolumeLoadObject(volumeId)`, `ToolGroupManager.destroyToolGroup(id)`,
`URL.revokeObjectURL(blobUrl)`, and abort any in-flight fetch. Each viewer instance
uses unique engine/tool-group/viewport ids (a module counter) so many viewers
(compare, grid) coexist safely.

## Scroll behavior

`StackScrollTool` is bound to the mouse wheel, and the listener is scoped to the
viewport element - so the wheel scrubs slices only when the cursor is over a
viewer, and the page scrolls normally otherwise. This fixes Papaya's global
scroll-hijack. To require a modifier instead, change the binding in `toolGroup.ts`
to `{ mouseButton: Wheel, modifierKey: Ctrl }`.

## Version pinning (important)

All four packages must share ONE version (currently `2.19.16`):
`@cornerstonejs/core`, `@cornerstonejs/tools`, `@cornerstonejs/nifti-volume-loader`
(and `@cornerstonejs/dicom-image-loader` if ever added). `@latest` is v5 (breaking).

## Using it

```tsx
import dynamic from "next/dynamic";
const NiftiViewer = dynamic(() => import("@/components/viewer/NiftiViewer"), { ssr: false });

// Load a backend modality (fetches get-nifti?file_type=T2 with the auth cookie):
<NiftiViewer fileType="T2" reloadToken={version} layout="triplanar" />

// Load an arbitrary URL (demo / "view any file"):
<NiftiViewer fileType="demo" sourceUrl="/samples/demo_brain.nii.gz" />
```

Bump `reloadToken` to force a refetch (e.g. after a new prediction completes).
