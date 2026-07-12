# History and Provenance

## Source repos

This monorepo was assembled on 2026-07-12 by merging three repos:

| Source | Branch used | Became |
|--------|-------------|--------|
| `github.com/ai-vbrain/MRI-scanner-frontend` | `dev` | `apps/frontend` |
| `github.com/ai-vbrain/backend_v0` | `develop` | `apps/backend` |
| `github.com/Sanchopancho992/mri-viewer` | `main` | folded into `apps/frontend/src/components/viewer` (patterns only) |

Notes for anyone going back to the originals:
- The frontend `main` branch is an OLD Vercel/HPC version - do not use it.
- The backend `develop` branch is the clean one (34 files). The backend `main`
  branch has ~45 junk `*_FIX_SUMMARY.md` files and an abandoned GCP/GKE migration
  - do not use it.
- The viewer prototype used Cornerstone3D but with a fake NIfTI->DICOM conversion
  hack because the author hadn't found `@cornerstonejs/nifti-volume-loader`. The
  new viewer loads NIfTI natively and drops that hack entirely.

The authoritative prior document is
`AI-vBrain Deployment Documentation.docx` (author Miranda Conn, 29-Aug-2025),
which described the AWS deployment. Its still-relevant content is distilled into
[deployment-aws.md](deployment-aws.md), [adding-a-model.md](adding-a-model.md),
[security.md](security.md), and [local-dev.md](local-dev.md).

## Scan types / models

The pipeline takes a **T1** scan and predicts other modalities from it:
T2, PD, FLAIR, SWI, DWI, ADC (via `process_and_predict_task`), MRA angiography
(`MRASAG` / MRA V1, `MRA_LATENT` / MRA V3), and vasculature (`UB2` / MRA V2). The
"Compare" mode shows a prediction against an uploaded ground-truth scan.

## Feature wishlist (from the original doc's "Future Work")

Not implemented; recorded here so it isn't lost. Frontend: DICOM upload, "download
predictions" button, progress bars, demo mode, landing/about page, password reset,
profile + delete-account, per-prediction delete, mobile layout, CT support.
Backend: faster `process_scan`, `convert_nifti_to_dicom` route, auto-delete on
session expiry, refresh tokens, CT models. See [STATUS.md](../STATUS.md) for what
this pass did and did not do.
