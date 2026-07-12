# saved_models_serving/

This directory holds the TensorFlow SavedModels that TensorFlow-Serving loads
for **real** inference. The models are large and are **gitignored** - they are
NOT part of this repo.

## You do NOT need these for local development

The app defaults to `INFERENCE_MODE=mock`, which produces synthetic predictions
with numpy only. The whole upload -> process -> predict -> view flow works with
no models and no GPU. This folder can stay empty for local dev/demos.

## For real inference (`INFERENCE_MODE=grpc`)

Download the 9 SavedModels (from the HPC / Google Drive / EC2 - see the original
deployment doc) and place them here, each under a `1/` version folder:

```
saved_models_serving/
  ADC/1/{saved_model.pb, keras_metadata.pb, assets/, variables/}
  DWI/1/...
  FLAIR/1/...
  MRA_LATENT/1/...
  MRASAG/1/...
  PD/1/...
  SWI/1/...
  T2/1/...
  UB2/1/...
```

The models must match the names/entries in `apps/backend/models.config`, and the
per-model input/output tensor names hardcoded in
`apps/backend/app/tasks/worker_tasks.py` (`input_name_dict` / `output_name_dict`).
To discover a new model's tensor names, start it in TF-Serving and run:

```
curl http://localhost:8501/v1/models/<NAME>/metadata
```

Then start the stack with real inference:

```
docker compose --profile grpc up --build
# and set INFERENCE_MODE=grpc in your .env
```
