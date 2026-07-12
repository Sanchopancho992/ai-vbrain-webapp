# AI-vBrain - MRI Scan Analysis Webapp

This file orients a fresh Claude Code session (or any developer) with zero prior
context. Read it fully before making changes. Companion docs: [STATUS.md](STATUS.md)
(what's done / what remains) and the [docs/](docs/) folder (deep-dives).

## What this app is

AI-vBrain ingests a brain MRI scan (a **T1** NIfTI file), preprocesses it, and uses
deep-learning models to **synthesize other MRI modalities and lesion maps** from it
(T2, FLAIR, PD, SWI, DWI, ADC, plus MRA angiography and vasculature). Results are
shown in an interactive medical-image viewer. It was a deployed demo at
`scanner.ai-vbrain.com` (AWS EC2 GPU); this repo is the cleaned-up, merged, and
polished successor built to run locally with **no GPU and no models**, and to be
deploy-ready for AWS when funding arrives.

This monorepo was assembled from three earlier repos:
`ai-vbrain/MRI-scanner-frontend@dev` (frontend), `ai-vbrain/backend_v0@develop`
(backend), and `Sanchopancho992/mri-viewer` (a Cornerstone viewer prototype whose
patterns were folded into the new viewer). See [docs/history.md](docs/history.md).

## Architecture

```
apps/frontend   Next.js 14 (App Router, TypeScript, Tailwind + Ant Design)
                Medical image viewer = Cornerstone3D loading NIfTI natively.
apps/backend    FastAPI + Celery (Redis broker) + TensorFlow-Serving + Postgres + S3
docker-compose.yml   Orchestrates the whole stack for local dev (CPU only)
saved_models_serving/   TF SavedModels for REAL inference (gitignored; not needed for mock)
secrets/        Dev Docker secrets (gitignored; copy from *.example)
docs/           Deep-dive documentation
```

Request flow (the thing to understand):
1. **Upload** a T1 NIfTI -> `POST api/scanner/displayrooms/upload-nifti`.
2. **Preprocess** -> `process-nifti` dispatches the Celery `process_scan` task
   (ANTs registration + bias correction + resample). Frontend polls
   `api/process/result/{task_id}` until `completed`.
3. **Predict** a modality -> `POST api/predict/{type}` dispatches a Celery predict
   task that (in real mode) calls TensorFlow-Serving over **gRPC (port 8500)**.
   Frontend polls the same result endpoint.
4. **View** -> `get-nifti?file_type=T2` streams the result NIfTI; the frontend
   loads it into the Cornerstone viewer.

## Running locally (no GPU, no models) - the default

Prerequisites: **Docker Desktop** (with WSL2 on Windows) and ~16GB RAM. See
[docs/local-dev.md](docs/local-dev.md) for RAM/BIOS notes carried over from the
original deployment doc.

```bash
# 1. Create dev secrets and env (once):
cp secrets/SECRET_KEY.txt.example   secrets/SECRET_KEY.txt
cp secrets/POSTGRES_PWD.txt.example secrets/POSTGRES_PWD.txt
cp .env.example .env

# 2. Start everything in MOCK inference mode (no models, no GPU):
docker compose up --build
```

Then open `http://localhost:3000`. Backend is on `:8000`, Flower (Celery monitor)
on `:5555`. Register a user, upload a NIfTI (see below), and run the flow.

**Mock inference mode** (`INFERENCE_MODE=mock` in `.env`, the default) makes the
predict tasks return synthetic-but-plausible volumes using numpy only - so the
FULL upload -> process -> predict -> view flow works with no TensorFlow, no gRPC,
no GPU, and no downloaded models. This is the key to developing offline.

**`FAST_PROCESSING=true`** (default) skips the slow ANTs SyN registration so
demos aren't dominated by minutes of CPU preprocessing. Set `false` for the real
preprocessing pipeline.

Standalone viewer check (no backend/login needed): open
`http://localhost:3000/viewer-demo` - it loads a bundled sample NIfTI directly.

Sample NIfTI files for testing: `apps/frontend/public/samples/demo_brain.nii.gz`
is a small synthetic volume. For realistic data, any public brain T1 `.nii/.nii.gz`
works (e.g. OHIF/Cornerstone sample assets).

## Running with REAL inference (needs models + more setup)

1. Put the 9 SavedModels in `saved_models_serving/<NAME>/1/` (see that folder's
   README - names: ADC, DWI, FLAIR, MRA_LATENT, MRASAG, PD, SWI, T2, UB2).
2. Set `INFERENCE_MODE=grpc` in `.env`.
3. `docker compose --profile grpc up --build` (this starts the `tf_serving`
   container, which is otherwise not started).

Per-model input/output tensor names are hardcoded in
`apps/backend/app/tasks/worker_tasks.py` (`input_name_dict` / `output_name_dict`).
To add a model, see [docs/adding-a-model.md](docs/adding-a-model.md).

## Deploying to AWS (when funding arrives)

The real gRPC/TF-Serving path is preserved untouched behind the flags above, so
production behavior is unchanged from the original deployment. See
[docs/deployment-aws.md](docs/deployment-aws.md) for the EC2 GPU + ECR + RDS +
S3 + Secrets Manager architecture carried over from the original deployment doc.

## Critical invariants and gotchas (read before editing)

- **Native NIfTI viewing.** The frontend viewer (`apps/frontend/src/components/viewer/`)
  uses `@cornerstonejs/nifti-volume-loader` to load `.nii/.nii.gz` natively. All
  four `@cornerstonejs/*` packages MUST stay pinned to the SAME version (currently
  `2.19.16`). Do NOT bump one without the others, and do NOT use `@latest` (that's
  Cornerstone v5, a breaking change). See [docs/viewer.md](docs/viewer.md).
- **The viewer fetches bytes itself, then gunzips, then hands Cornerstone a
  `blob:` URL.** This is deliberate: the loader's own fetch doesn't send the JWT
  cookie (cross-origin) and detects gzip by URL extension. Don't "simplify" it to
  pass the backend URL straight to the loader - it will 401 and mis-parse gzip.
- **Mock vs real inference is a per-task branch** in `worker_tasks.py`. The
  `import tensorflow`/`grpc` lines live INSIDE the `else` (grpc) branch so mock
  mode never imports TensorFlow - keep it that way (it's what makes mock mode
  immune to TF/protobuf/grpcio version breakage).
- **Backend + worker share the `shared-data` Docker volume.** With `USE_S3=False`
  (local default), `find_nifti_file()` globs the LOCAL disk, so both services must
  see the same files. Never split that volume, or the pipeline silently 404s.
- **`SECRET_KEY` is read from `/run/secrets/secret_key`** at import with no
  fallback; the backend crashes on boot if `secrets/SECRET_KEY.txt` is missing.
- **`@icr/polyseg-wasm` is stubbed** (see `next.config.mjs` + `polysegStub.js`).
  Cornerstone tools imports it for surface segmentation, which we don't use; it's
  an emscripten wasm module that won't bundle under Next. Leave the stub in place.
- **Cornerstone is client-only.** Import viewer components with
  `dynamic(..., { ssr:false })` or ensure they're inside a `"use client"` tree.
  `reactStrictMode` is `false` (WebGL double-init).

## Security debt (do NOT ship to real patients without addressing)

Cookies are currently `httponly=False`/`secure=False`, `SECRET_KEY` is a plaintext
dev value, there are no refresh tokens (hard 3h logout), and the backend API port
is publicly exposed in the AWS setup. See [docs/security.md](docs/security.md) for
the full checklist before any non-demo use.

## Conventions

- Frontend: TypeScript, Ant Design components, Tailwind for layout. Theme colors:
  primary `#3c436b`, accent `#dcff9d`.
- Backend: FastAPI + Celery. CPU-intensive work goes in a Celery task in
  `worker_tasks.py`.
- Don't edit auto-generated files. Put each sentence on its own line in long
  Markdown. Use plain `-`, never em dashes.
