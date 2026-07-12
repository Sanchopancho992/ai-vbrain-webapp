# Deploying to AWS

(Condensed from the original AI-vBrain deployment documentation. Use this when
funding is available and real inference is needed. Nothing here has been re-tested
in this merge pass - treat it as the known-good prior architecture to restore.)

## Architecture

- **EC2 (GPU)** runs the whole stack via `docker compose` on the instance. The
  original instance was `g4dn`-class in `ap-northeast-2`. It was part of an Auto
  Scaling Group pinned to min=max=1.
- **ECR** stores the built frontend/backend images
  (`.../ai-vbrain-demo/frontend-s3`, `.../backend-s3`).
- **RDS (PostgreSQL)** `ai-vbrain-users` holds user accounts. Credentials come
  from **AWS Secrets Manager** at runtime when `ENVIRONMENT=production`.
- **S3** `ai-vbrain-webapp-files` stores user uploads + predictions when
  `USE_S3=True`. CORS on the bucket controls which web origins may call it.
- **Secrets Manager** holds the DB secret and should hold `SECRET_KEY` (see
  [security.md](security.md) - it was plaintext before).
- Cost note from the doc: most services < $10/mo total, but the GPU EC2 was
  ~$30/day. Take the instance down (ASG desired=0) to stop charges.

## Build & push images

```bash
# authenticate to ECR
aws ecr get-login-password --region ap-northeast-2 \
  | docker login --username AWS --password-stdin <acct>.dkr.ecr.ap-northeast-2.amazonaws.com
# build production images (GPU Dockerfile) and push
docker tag <image_id> <acct>.dkr.ecr.ap-northeast-2.amazonaws.com/ai-vbrain-demo/backend-s3:latest
docker push <acct>.dkr.ecr.ap-northeast-2.amazonaws.com/ai-vbrain-demo/backend-s3:latest
# (repeat for frontend-s3)
```

The backend ships two production-oriented Dockerfiles/compose files carried over:
`apps/backend/Dockerfile` (CUDA base) and `apps/backend/docker-compose.deploy.yml`
(the EC2 mirror: `gpus: all`, `tensorflow/serving:latest-gpu`, RDS via Secrets
Manager, `ENVIRONMENT=production`). Use these as the deployment reference.

## On the EC2 instance

1. Put `saved_models_serving/`, the `mra_model`, and `secrets/` on the box (they
   are gitignored).
2. Create `.env` with the production values (POSTGRES_* pointing at RDS,
   `POSTGRES_SECRET_MANAGER_NAME`, `S3_BUCKET_NAME`, AWS keys/region).
3. Copy `docker-compose.deploy.yml` -> `docker-compose.yml` and `models.config`.
4. Authenticate to ECR, `docker pull` the latest images, `docker compose up`.
5. Point the domain (`scanner.ai-vbrain.com`) at the instance IP if it changed.

## Reducing GPU cost (from the doc's Future Work)

Only the TF-Serving service needs a GPU. A promising direction is to run just
TF-Serving on an HPC/GPU box and call it over gRPC from a CPU-only AWS instance -
turning the expensive GPU EC2 into a cheap CPU EC2. The mock/grpc split in this
repo already isolates inference behind `INFERENCE_MODE`, which makes pointing the
predict tasks at a remote TF-Serving (via `TF_SERVING_HOST`/`TF_SERVING_PORT`)
straightforward.

## Known deployment issues (from the doc)

- **Out of EBS storage**: one or two processed T1 files stay on local disk per
  active session (see the `find_nifti_file` local-disk coupling in
  [CLAUDE.md](../CLAUDE.md)). Add EBS or periodically clear the shared volume.
- **process_scan (ANTs) is CPU-bound and slow** and can crash low-power machines;
  it's the main preprocessing bottleneck.
