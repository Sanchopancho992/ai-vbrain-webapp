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
                Medical image viewer = Cornerstone3D v5 loading NIfTI natively.
apps/backend    FastAPI + Celery (Redis broker) + TensorFlow-Serving + Postgres + S3
docker-compose.yml   Orchestrates the whole stack for local dev (CPU only)
saved_models_serving/   TF SavedModels for REAL inference (gitignored; not needed for mock)
secrets/        Dev Docker secrets (gitignored; copy from *.example)
assets/         Design source of truth: mockup JPEGs + AI_vBrain_Icons/ (the icon set)
docs/           Deep-dive documentation
```

### Frontend UI (redesigned to the AI_vBrain mockups)

The UI is a route-based app under a shared **AppShell** (sidebar + content),
styled with a dark-slate + lime design system. The old 1200-line `UserDisplay`
god-component is NOT used - it and other legacy pieces remain in the tree but the
live app is the `/app/*` routes:

```
src/app/page.tsx            -> redirects to /app/upload
src/app/(auth)/login        -> LoginView (register/sign-in, uses lib/api.ts)
src/app/app/layout.tsx      -> wraps pages in <AppShell> (sidebar + auth guard)
src/app/app/upload          -> Upload page ("Load sample brain" runs the real flow)
src/app/app/results         -> modality grid (8 NiftiViewer tiles)
src/app/app/results/[mod]   -> MprViewer (T1..) OR VolumeViewer3D (vasculature)
src/app/app/report          -> client-side report generation
src/app/app/workspace       -> processing-history table (from api/admin/*)
src/app/app/settings|help   -> styled pages
src/app/viewer-demo         -> standalone viewer (no backend/login)

src/lib/api.ts              -> central API client (all fetches, auth, polling)
src/lib/cornerstone/        -> csInit, niftiSource (fetch+gunzip+blob), toolGroup,
                               sharedEngine (ONE WebGL context), polysegStub
src/components/shell/        -> AppShell, Sidebar
src/components/viewer/       -> NiftiViewer (grid/generic), MprViewer (crosshairs
                               MPR + readout + toolbar), VolumeViewer3D (VOLUME_3D
                               volume rendering + TrackballRotate), NiftiViewerCompat
src/components/UI/           -> Icon (uses public/icons/*.png), Card, LimeButton
```

**Demo mode:** `AppShell` calls `api.me()`. If the backend is *unreachable* it
enters DEMO mode (viewers fall back to the bundled `brain_t1.nii.gz`) so the whole
UI is browsable with no backend. If the backend is up but there's no session it
redirects to `/login`.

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
on `:5555`.

**Logging in:** there is no seeded account. Go to `/login`, click the **"Create
account"** tab, enter any email + password (it registers + signs you in), then
you land on `/app/upload`. On Upload, click **"Load sample brain"** to run the
bundled real T1 through the full upload -> process -> predict -> view flow.
(Backend endpoint gotcha: `POST /api/register` takes a **JSON** body
`{email,password}`; `POST /api/login` takes **form-urlencoded** `username`/`password`.
The `lib/api.ts` client already does this correctly.)

Smoke test the whole backend flow headlessly: `bash scripts/smoke.sh` (needs the
stack up).

**Mock inference mode** (`INFERENCE_MODE=mock` in `.env`, the default) makes the
predict tasks return synthetic-but-plausible volumes using numpy only - so the
FULL upload -> process -> predict -> view flow works with no TensorFlow, no gRPC,
no GPU, and no downloaded models. This is the key to developing offline.

**`FAST_PROCESSING=true`** (default) skips the slow ANTs SyN registration so
demos aren't dominated by minutes of CPU preprocessing. Set `false` for the real
preprocessing pipeline.

Standalone viewer check (no backend/login needed): open
`http://localhost:3000/viewer-demo` - it loads a bundled sample NIfTI directly.

Sample NIfTI: `apps/frontend/public/samples/brain_t1.nii.gz` is a **real** T1 head
scan (from the MIT-licensed niivue image set). It's the demo/fallback volume used
everywhere. Any public brain `.nii/.nii.gz` also works.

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
  `@cornerstonejs/*` packages MUST stay pinned to the SAME version (currently
  **`5.4.17`** - Cornerstone v5). Do NOT bump one without the others. See
  [docs/viewer.md](docs/viewer.md).
- **ONE shared WebGL rendering engine.** All viewers add/remove viewports on a
  single `RenderingEngine` (`src/lib/cornerstone/sharedEngine.ts`) via
  `enableElement`/`disableElement`. Do NOT do `new RenderingEngine(...)` per viewer
  - creating many engines exhausts the browser's ~16 WebGL context limit and vtk.js
  crashes in `getGLInformations` (`reading 'join'`). This was a real bug; keep the
  shared engine.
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

- Frontend: TypeScript + Tailwind for layout (Ant Design only where handy). Design
  system (see `tailwind.config.ts`): app bg `ink` `#0b0d11`, sidebar `panel`
  `#232a38`, cards `panel-card` `#2a3140`, accent `brand-lime` `#dcff9d`. Custom
  icons in `public/icons/` (from `assets/AI_vBrain_Icons/`), some with
  `_click`/`_unclick` states (see `components/UI/Icon.tsx`).
- Backend: FastAPI + Celery. CPU-intensive work goes in a Celery task in
  `worker_tasks.py`.
- Don't edit auto-generated files. Put each sentence on its own line in long
  Markdown. Use plain `-`, never em dashes.
