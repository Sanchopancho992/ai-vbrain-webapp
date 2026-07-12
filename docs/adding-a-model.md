# Changing, Adding, and Predicting with a Model

(Adapted from the original AI-vBrain deployment documentation.)

Real inference uses TensorFlow-Serving, which loads SavedModels listed in
`apps/backend/models.config` from `saved_models_serving/<NAME>/1/`. The 9 models:
`ADC, DWI, FLAIR, MRA_LATENT, MRASAG, PD, SWI, T2, UB2`.

## Updating an existing model

1. Get the new model in TensorFlow **SavedModel** format (a folder containing
   `saved_model.pb`, `keras_metadata.pb`, `assets/`, `variables/`).
2. Replace the contents of `saved_models_serving/<NAME>/1/` with it (back up first).
3. Restart with real inference: `docker compose --profile grpc up` and
   `INFERENCE_MODE=grpc`. Test the prediction from the UI.

## Adding a new model

1. Place it at `saved_models_serving/MY_MODEL/1/` (SavedModel layout as above).
2. Add an entry to `apps/backend/models.config`:
   ```
   config {
     name: "MY_MODEL"
     base_path: "/app/saved_models/MY_MODEL"
     model_platform: "tensorflow"
   }
   ```
3. Discover the model's input/output tensor names. Start the stack with the
   `grpc` profile, then query TF-Serving's REST metadata endpoint:
   ```
   curl http://localhost:8501/v1/models/MY_MODEL/metadata
   ```
   Look under `serving_default` -> `inputs` (the key, e.g. `input_1`) and
   `outputs` (e.g. `conv3d_13`).
4. Add those to `input_name_dict` and `output_name_dict` in
   `apps/backend/app/tasks/worker_tasks.py`, and wire a predict route/task if the
   model is a new modality (mirror `process_and_predict_task`).
5. Add a matching mock branch in `app/services/mock_inference.py` so the model is
   also viewable in mock mode.

## How inference is called

Predict tasks call TF-Serving over **gRPC on port 8500** (not the REST port 8501,
which is only used for the metadata query above). The tensor is built as
`(1, 256, 256, 64)` float32. See `worker_tasks.py` for the exact request/response
handling and the rotate/flip post-processing applied to results.

## Model formats note (historical)

Some older AI-vBrain models were distributed as `.pkl`/`.h5` under different names.
TF-Serving requires SavedModel format; ADC and DWI were converted, which may have
affected them slightly - re-verify converted models against originals if accuracy
matters. (From the original deployment doc's "Model Formats" section.)
