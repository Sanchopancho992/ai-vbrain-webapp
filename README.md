# AI-vBrain

An MRI scan analysis webapp: upload a brain **T1** MRI (NIfTI), and deep-learning
models synthesize other MRI modalities and lesion/vasculature maps, shown in an
interactive medical-image viewer.

This is a single monorepo (Next.js frontend + FastAPI/Celery backend) built to run
**locally with no GPU and no models** via a mock-inference mode, and to be
deploy-ready for AWS.

## Quick start

```bash
cp secrets/SECRET_KEY.txt.example   secrets/SECRET_KEY.txt
cp secrets/POSTGRES_PWD.txt.example secrets/POSTGRES_PWD.txt
cp .env.example .env
docker compose up --build
```

Open `http://localhost:3000`. Standalone viewer demo (no backend needed):
`http://localhost:3000/viewer-demo`.

## Docs

- [CLAUDE.md](CLAUDE.md) - architecture, how to run, invariants (read this first).
- [STATUS.md](STATUS.md) - what works, what's left, next steps.
- [docs/](docs/) - viewer, local dev, adding a model, AWS deployment, security, history.

## Layout

```
apps/frontend   Next.js 14 + Cornerstone3D (native NIfTI viewer)
apps/backend    FastAPI + Celery + TensorFlow-Serving + Postgres + S3
docker-compose.yml   Local dev stack (CPU only; tf_serving behind --profile grpc)
scripts/smoke.sh     End-to-end HTTP smoke test
```

## License

Private project. Not for clinical use - see [docs/security.md](docs/security.md).
