# Local Development

The whole app runs on a CPU with no models via mock inference. See
[CLAUDE.md](../CLAUDE.md) for the quick-start; this doc has the details and the
hardware/OS notes carried over from the original deployment documentation.

## Prerequisites

- **Docker Desktop** (Windows/macOS) or Docker + Docker Compose (Linux).
- **RAM: >= 16 GB.** Even in mock mode the images (ANTs, scipy, etc.) are large.
  On Windows, Docker Desktop runs in a WSL2 VM that may cap container RAM; raise it
  by creating `C:\Users\<you>\.wslconfig` with:
  ```
  [wsl2]
  memory=15GB
  ```
  and restarting. (From the original deployment doc.)
- **BIOS virtualization** must be enabled for Docker Desktop (Task Manager ->
  Performance -> CPU -> "Virtualization: Enabled"). (From the original doc.)
- Disk: ~40 GB free. WSL2's virtual disk grows and doesn't auto-shrink; run
  `docker builder prune` periodically during development.

## First run

```bash
cp secrets/SECRET_KEY.txt.example   secrets/SECRET_KEY.txt
cp secrets/POSTGRES_PWD.txt.example secrets/POSTGRES_PWD.txt
cp .env.example .env
docker compose up --build
```

Services and ports:
- frontend  `http://localhost:3000`
- backend   `http://localhost:8000` (FastAPI; docs at `/docs`)
- flower    `http://localhost:5555` (Celery task monitor)
- postgres  `localhost:5432`, redis `localhost:6379`
- tf_serving only starts with `docker compose --profile grpc up` (real inference)

## Key env vars (`.env`)

| Var | Default | Meaning |
|-----|---------|---------|
| `INFERENCE_MODE` | `mock` | `mock` = numpy synthetic predictions; `grpc` = real TF-Serving. |
| `FAST_PROCESSING` | `true` | Skip slow ANTs SyN registration for quick demos. |
| `USE_S3` | `False` | `False` = store files on the local `shared-data` volume. |
| `NEXT_PUBLIC_DOMAIN` | `http://localhost:8000/` | Backend base URL (trailing slash required). |

## Developing without Docker (frontend only)

The frontend can run on its own for viewer/UI work:
```bash
cd apps/frontend
npm install
NEXT_PUBLIC_DOMAIN=http://localhost:8000/ npm run dev
```
Open `http://localhost:3000/viewer-demo` to exercise the viewer with a bundled
sample NIfTI (no backend needed). Pages that call the backend (login, scanner)
need the backend running.

## Frontend iteration notes

- Node 20+ (works on 24). `npm run dev` hot-reloads.
- Cornerstone is client-only; import viewer components via `dynamic(..., {ssr:false})`.
- `next.config.mjs` stubs `@icr/polyseg-wasm` and sets `reactStrictMode:false`
  (WebGL double-init). Don't revert those without reading [viewer.md](viewer.md).

## Backend iteration notes

- Code hot-reloads via the `./apps/backend/app` bind mount + uvicorn `--reload`.
- The API loads an ANTs template at import (`app/services/image_processing.py`);
  the template is committed, so it boots offline.
- CPU-heavy work must be a Celery task in `app/tasks/worker_tasks.py`.
- To exercise real inference, put models under `saved_models_serving/` and use
  `docker compose --profile grpc up` with `INFERENCE_MODE=grpc`.

## Troubleshooting

- **Backend crashes on boot with "Secret file not found"**: you didn't create
  `secrets/SECRET_KEY.txt` (copy from the `.example`).
- **Predict hangs for ~10 min then errors**: you're in `grpc` mode without models
  / without the `tf_serving` service. Use `INFERENCE_MODE=mock`.
- **Out of disk**: `docker builder prune`, and clear the `shared-data` volume:
  `docker run --rm -v ai-vbrain_shared-data:/data alpine sh -c "rm -rf /data/*"`.
- **Frontend can't reach backend**: check `NEXT_PUBLIC_DOMAIN` has a trailing slash.
