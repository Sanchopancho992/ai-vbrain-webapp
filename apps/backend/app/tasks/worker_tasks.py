from app.celery_config import celery_app
import logging
from ..services.image_processing import *
from ..models import PredictionResult
from fastapi import HTTPException
import scipy
from ..services.prediction_helpers import extract_and_resize_all_slices
from app.services.file_handling import (
    get_local_user_directory,
    get_user_folder,
    save_slice_as_png,
    read_nifti_file,
    clean_up_temp_file,
    upload_local_to_s3,
    get_S3_key_from_local_user_directory,
    push_numpy_to_S3_as_Nifti,
    s3_file_exists,
    get_signed_url,
    download_s3_to_tempfile,
    upload_to_s3
)
import dill
from ..config import USE_S3, INFERENCE_MODE, FAST_PROCESSING
from ..services.mock_inference import (
    mock_predict,
    mock_latent_and_mra,
    mock_vasculature_slice,
)

"""
This file defines tasks which run on Celery workers.
Any CPU-intensive intensive function should be defined as a task here, as it allows celery to run it in the background whilst still processing other requests.
"""

#----------------------A note-------------------
#Inside celery tasks there are imports - this is deliberate
#It prevents modules like tensorflow from interfering when ran in paralell
#Each celeray task is like a modular program, hence contains its own inports for dangerous things like tf

#Config for accessing tensorflow serving
#Tensorflow-serving is a Docker service that we can make calls to to ask for inference (like an API). It can handle multiple inference requests in parallel.
host = os.getenv("TF_SERVING_HOST", "localhost")
port = os.getenv("TF_SERVING_PORT", "8500")
use_GPU = os.getenv("USE_GPU", "False").lower() == "true"


post_process = False
max_msg_size = 1024 * 1024 * 50 

mramodel_path = "."
base_model_path = "/app/saved_models"

#These give the input and output names of each model, so that the correct request can be sent to tf-serving
input_name_dict = {"T2": "input_1","PD": "input_1", "FLAIR": "input_2", "SWI": "input_2", "ADC": "input_1", "MRA_LATENT": "input_4" , "MRASAG": "input_1", "DWI": "input_1"}
output_name_dict = {"T2": "conv3d_13", "PD": "conv3d_13", "FLAIR": "conv3d_19", "SWI": "conv3d_19" , "ADC": "conv3d_19", "MRA_LATENT": "latent_features",  "MRASAG": "conv3d_26", "DWI": "conv3d_20"}

model_dict = {"T2": None, "SWI": None, "PD":None, "MRASAG": None, "ADC": None, "FLAIR": None, "DWI":None}
model_names_dict = {"T2": "t21_1.pkl", 
                    "SWI": "Gbatcadj_mol22_ssi1mraUt11pnt.pkl", 
                    "PD":"PD1_1.pkl", 
                    "MRASAG": "z1000_256_4.pkl", 
                    "ADC": "bfmei256_mol22adc_ssim.h5",
                    "FLAIR": "flairf.pkl", 
                    "DWI":"bestag256_mol22_ssim.h5"}

#This task is used for predict functionality of the standard models
@celery_app.task(name="process_and_predict")
def process_and_predict_task(file_path: str,scan_type: str, userID:str):
    """Process and predict using the provided model and scan type."""
    #Get user specific file directory
    output_dir = get_local_user_directory(get_user_folder(userID))

    try:
        logging.info(f"Loading image from {file_path}")

        # Select appropriate image loading function if needed in future
        image = load_imageM(file_path)

        # Add batch dimension
        image = np.expand_dims(image, axis=0)
        image = image.astype(np.float32)
        logging.info(f"Image shape: {image.shape}")

        if INFERENCE_MODE == "mock":
            #No GPU/models needed - synthesize a plausible prediction volume.
            result = mock_predict(image, scan_type)
        else:
            #Do tensorflow/grpc import here (not at module/function top) for thread
            #security AND so mock mode never imports TensorFlow.
            import grpc
            from tensorflow_serving.apis import predict_pb2, prediction_service_pb2_grpc
            import tensorflow as tf
            if use_GPU:
                gpus = tf.config.list_physical_devices("GPU")
                for gpu in gpus:
                    tf.config.experimental.set_memory_growth(gpu, True)
            else:
                tf.config.set_visible_devices([], 'GPU')

            #Set up a link to tf-serving so that the request for inference can be done in paralell
            #TF-serving automatically loads the models given in models.config and is ready to receive inference requests

            #---START OF TF-SERVING REQUEST

            channel = grpc.insecure_channel(f"{host}:{port}",
                                            options=[
                                                    ('grpc.max_send_message_length', max_msg_size),
                                                    ('grpc.max_receive_message_length', max_msg_size),
                                                ]
                                            )
            stub = prediction_service_pb2_grpc.PredictionServiceStub(channel)

            request = predict_pb2.PredictRequest()
            request.model_spec.name = scan_type
            request.inputs[input_name_dict[scan_type]].CopyFrom(
                tf.make_tensor_proto(image, dtype=tf.float32)
            )
            response = stub.Predict(request, timeout=600.0)


            result = tf.make_ndarray(response.outputs[output_name_dict[scan_type]])

            #----END OF TF-SERVING REQUEST---


        logging.info(f"Result shape : {result.shape}")
        
        if post_process:
            result = np.squeeze(result)
            result = preprocess_3d_volume(result)
            result = np.expand_dims(result, axis=0)
        logging.info(f"{scan_type} result shape: {result[0].shape}")

        # Rotate the result 90 degrees around the Z-axis and flip
        logging.info(f"Rotating {scan_type} result around Z-axis by 90 degrees")
        rotated_result = scipy.ndimage.rotate(
            result[0], angle=270, axes=(1, 0), reshape=False
        )
        rotated_result = np.flipud(rotated_result)
        logging.info(f"Rotated {scan_type} result shape: {rotated_result.shape}")

        # Save result as NIfTI file
        output_filename = f"{scan_type}_processed_{os.path.basename(file_path)}"
        output_file_path = os.path.join(output_dir, output_filename)

        

        if USE_S3:
            #Dont save locally, instead push the predicted volume to remote storage
            s3_key = get_S3_key_from_local_user_directory(output_file_path)
            push_numpy_to_S3_as_Nifti(s3_key, rotated_result)
        
        else:
            nib.save(nib.Nifti1Image(rotated_result, np.eye(4)), output_file_path)

        result= PredictionResult(vasculature_nifti_paths=[output_file_path])
        return result.model_dump()
    except Exception as e:
        logging.error(f"Processing failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")

#This task handles predictions of MRA V1
@celery_app.task(name="process_and_predict_mrasag_task")
def process_and_predict_mrasag_task(
    file_path: str, userID, apply_cropping=False, apply_adjustments=False
    ):
    """Process and predict using the MRASAG model with optional cropping and enhancements."""
    output_dir = get_local_user_directory(get_user_folder(userID))

    try:
        logging.info(f"Loading image from {file_path}")

        # Load and preprocess image
        image = load_imageM(file_path)
        image = np.expand_dims(image, axis=0)
        logging.info(f"Image shape: {image.shape}")
        image = image.astype(np.float32)
        # Predict with MRASAG model
        logging.info("Predicting with MRASAG model")

        if INFERENCE_MODE == "mock":
            result = mock_predict(image, "MRASAG")
        else:
            #Do tensorflow/grpc import here for thread security and so mock mode
            #never imports TensorFlow.
            import grpc
            from tensorflow_serving.apis import predict_pb2, prediction_service_pb2_grpc
            import tensorflow as tf
            if use_GPU:
                gpus = tf.config.list_physical_devices("GPU")
                for gpu in gpus:
                    tf.config.experimental.set_memory_growth(gpu, True)
            else:
                tf.config.set_visible_devices([], 'GPU')

            #Set up a link to tf-serving so that the request for inference can be done in paralell

            #----START OF TF-SERVING REQUEST---

            channel = grpc.insecure_channel(f"{host}:{port}",
                                            options=[
                                                    ('grpc.max_send_message_length', max_msg_size),
                                                    ('grpc.max_receive_message_length', max_msg_size),
                                                ]
                                            )
            stub = prediction_service_pb2_grpc.PredictionServiceStub(channel)

            request = predict_pb2.PredictRequest()
            request.model_spec.name = "MRASAG"
            request.inputs[input_name_dict["MRASAG"]].CopyFrom(
                tf.make_tensor_proto(image, dtype=tf.float32)
            )
            response = stub.Predict(request, timeout=600.0)

            #logging.info("MRA output keys", response.outputs.keys())
            result = tf.make_ndarray(response.outputs[output_name_dict["MRASAG"]])
            logging.info(f"Image shape: {image.shape}")

            #----END OF TF-SERVING REQUEST---

        
        result = np.squeeze(result)

        # Always rotate and crop to central region
        result = rotate_3d_image(result, angle=270, axes=(1, 0))
        # result = crop_to_central_region(result, crop_size=(146, 146, 64))
        # result = sharpen_3d_image(result)

        # Optionally apply adjustments
        if apply_adjustments:
            logging.info("Adjusting contrast and enhancing lesion")
            #result = adjust_contrast(result)
            #result = enhance_lesion(result)
            result = apply_colormap(result, colormap="cubehelix")

        logging.info(f"MRASAG result shape: {result.shape}")

        # Save result as NIfTI file
        scan_type = (
            "MRASAG_MODIFIED" if apply_cropping or apply_adjustments else "MRASAG_RAW"
        )
        output_filename = f"{scan_type}_processed_{os.path.basename(file_path)}"
        output_file_path = os.path.join(output_dir, output_filename)

        if USE_S3:
            #Don't store locally, instead push to remote storage
            s3_key = get_S3_key_from_local_user_directory(output_file_path)
            push_numpy_to_S3_as_Nifti(s3_key, result)
        
        else:
            #Save as nifti locally
            nib.save(nib.Nifti1Image(result, np.eye(4)), output_file_path)

        result= PredictionResult(vasculature_nifti_paths=[output_file_path])
        return result.model_dump()
    except Exception as e:
        logging.error(f"Processing failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")
    
#MRA V3 predictions
@celery_app.task(name="process_and_predict_MRA")
def process_and_predict_MRA_task(file_path: str, scan_type: str, userID):
    """Process and predict MRA using the latent and mra models."""
    output_dir = get_local_user_directory(get_user_folder(userID))

    try:
        logging.info(f"Loading image from {file_path} using load_imageM")
        image = load_imageM(file_path)
        image = np.expand_dims(image, axis=0)


        image = image.astype(np.float32)
        logging.info(f"Image shape: {image.shape}")

        if INFERENCE_MODE == "mock":
            #Skip both the MRA_LATENT TF model and the local GPR mra_model;
            #synthesize an angiographic-looking volume directly.
            MRA_pred1 = mock_latent_and_mra(image)
        else:
            #Do tensorflow/grpc/dill-model loading here so mock mode never touches
            #TensorFlow or the (large, gitignored) local mra_model.
            import tensorflow as tf
            import grpc
            from tensorflow_serving.apis import predict_pb2, prediction_service_pb2_grpc
            from keras.layers import (Dense, LayerNormalization)
            from keras.models import Model, load_model
            if use_GPU:
                gpus = tf.config.list_physical_devices("GPU")
                for gpu in gpus:
                    tf.config.experimental.set_memory_growth(gpu, True)
            else:
                tf.config.set_visible_devices([], 'GPU')

            with open(os.path.join(mramodel_path, "mra_model"), "rb") as f:
                mra_model = dill.load(f)

            #Set up a link to tf-serving so that the request for inference can be done in paralell

            #----START OF TF-SERVING REQUEST---

            channel = grpc.insecure_channel(f"{host}:{port}",
                                            options=[
                                                    ('grpc.max_send_message_length', max_msg_size),
                                                    ('grpc.max_receive_message_length', max_msg_size),
                                                ]
                                            )
            stub = prediction_service_pb2_grpc.PredictionServiceStub(channel)

            request = predict_pb2.PredictRequest()
            request.model_spec.name = "MRA_LATENT"
            request.inputs[input_name_dict["MRA_LATENT"]].CopyFrom(
                tf.make_tensor_proto(image, dtype=tf.float32)
            )
            response = stub.Predict(request, timeout=600.0)


            result = tf.make_ndarray(response.outputs[output_name_dict["MRA_LATENT"]])

            #----END OF TF-SERVING REQUEST---

            latent_features = result

            MRA_pred1, _ = mra_model.predict(latent_features, return_std=True)
            MRA_pred1 = normalize(MRA_pred1.reshape((1, 256, 256, 64)))
        
        MRA_pred = MRA_pred1
        MRA_segmented = basic_vasculature_segmentation(MRA_pred1)

        logging.info(f"{scan_type} result shape: {MRA_pred.shape}")

        # Rotate and flip result
        # rotated_result = np.flipud(
        #     scipy.ndimage.rotate(MRA_pred[0], angle=270, axes=(1, 0), reshape=False)
        # )

        rotated_result =  np.flipud(MRA_pred[0])

        
        # rotated_segmented = np.flipud(
        #     scipy.ndimage.rotate(MRA_segmented[0], angle=270, axes=(1, 0), reshape=False)
        # )

        rotated_segmented =  np.flipud(MRA_segmented[0])
        
        
        logging.info(f"Rotated {scan_type} result shape: {rotated_result.shape}")

        # Save result as NIfTI file
        output_filename = f"{scan_type}_processed_{os.path.basename(file_path)}"
        output_file_path = os.path.join(output_dir, output_filename)
        segmented_filename = f"{scan_type}SEG_{os.path.basename(file_path)}"
        segmented_file_path = os.path.join(output_dir, segmented_filename)
        if USE_S3:
            #Don't store lcoally, instead push prediction to remote storage
            s3_key = get_S3_key_from_local_user_directory(output_file_path)
            push_numpy_to_S3_as_Nifti(s3_key, rotated_result)
            s3_key_seg = get_S3_key_from_local_user_directory(segmented_file_path)
            push_numpy_to_S3_as_Nifti(s3_key_seg, rotated_segmented)
        
        else:
            nib.save(nib.Nifti1Image(rotated_result, np.eye(4)), output_file_path)
            nib.save(nib.Nifti1Image(rotated_segmented, np.eye(4)), segmented_file_path)

        
        
        result= PredictionResult(vasculature_nifti_paths=[output_file_path])
        return result.model_dump()
    except Exception as e:
        logging.error(f"Processing failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")
    

#This is for processing images after upload then saving them
@celery_app.task(name="process_scan")
def process_scan_task(path: str, userID, output_file_type):
    #path will be a local path when this is called
    image = ants.image_read(path)
    if FAST_PROCESSING:
        #Demo/dev fast path: skip the slow SyN registration + N4 bias correction
        #(which can take minutes on a CPU) and only resample to 2mm isotropic.
        #The real preprocessing pipeline runs when FAST_PROCESSING is False.
        image = ants.resample_image(image, (2.0, 2.0, 2.0), False, 1)
        image = image.numpy()
    else:
        transformation = ants.registration(fixed=img_ants1, moving=image, type_of_transform='SyN', verbose=False)
        image2 = transformation["warpedmovout"]
        image = ants.n4_bias_field_correction(image2)
        image = ants.resample_image(image, (2.0, 2.0, 2.0), False,1)
        image = image.numpy()
    original_file_name = os.path.basename(path)
    processed_file_name = output_file_type +"_proc_"+original_file_name
    output_dir = get_local_user_directory(get_user_folder(userID))
    output_file_path = os.path.join(output_dir, processed_file_name)


    nib.save(nib.Nifti1Image(image, np.eye(4)), output_file_path)  #Save the processed image locally, at least temporarily
    
    if USE_S3:
        
        upload_local_to_s3(output_file_path)
        #we remove the original UNprocessed file from local storage as it is no longer needed and is backed up in the cloud
        os.unlink(path)

        #If we have just processed a T1 scan we will keep a local copy in memory for the duration of the session 
        #As this prevents any race conditions between workers and increases speed 
        #But if the file is not T1, we don't need to keep it local so now that it has been uploaded to S3 we delete it
        if (output_file_type != "T1"):
            os.unlink(output_file_path)
        

    return output_file_path

#This is part of the work done for MRA V2 where we predict the vasculature on 2D slices
@celery_app.task(name="preeict_vasculature_on_slice")
def predict_vasculature_on_slice_task(slice_2d):
    """Predict vasculature on a single 2D slice."""
    if INFERENCE_MODE == "mock":
        #No GPU/model needed - return a synthetic 2D vesselness map.
        return np.flipud(mock_vasculature_slice(slice_2d))

    #Do module level tensorflow import for thread security
    import grpc
    from tensorflow_serving.apis import predict_pb2, prediction_service_pb2_grpc
    import tensorflow as tf
    if use_GPU:
        gpus = tf.config.list_physical_devices("GPU")
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
    else:
        tf.config.set_visible_devices([], 'GPU')
    normalized_slice = normalize(slice_2d)
    slice_rgb = np.stack([normalized_slice] * 3, axis=-1)  # Convert to RGB
    slice_rgb = np.expand_dims(slice_rgb, axis=0)  # Expand for batch dimension

    image = slice_rgb.astype(np.float32)

    #Set up a link to tf-serving so that the request for inference can be done in paralell

    channel = grpc.insecure_channel(f"{host}:{port}",
                                    options=[
                                            ('grpc.max_send_message_length', max_msg_size),
                                            ('grpc.max_receive_message_length', max_msg_size),
                                        ]
                                    )
    stub = prediction_service_pb2_grpc.PredictionServiceStub(channel)

    request = predict_pb2.PredictRequest()
    request.model_spec.name = "UB2"
    request.inputs["input_8"].CopyFrom(
        tf.make_tensor_proto(image, dtype=tf.float32)
    )
    response = stub.Predict(request, timeout=600.0)


    result = tf.make_ndarray(response.outputs["Unet3plusR_output_final_activation"])
    # predicted_image = TRAINED_model.predict(slice_rgb)[0, :, :, 0]
    predicted_image = result[0, :, :, 0]

    result= np.flipud(predicted_image)
    return result

@celery_app.task(name="preeict_vasculature")
def predict_vasculature_task(file_path, userID):
    """Endpoint to predict vasculature using a pre-existing NIfTI file."""
    # Find the NIfTI file with a specific prefix 

    # Read NIfTI file and preprocess slices
    volume = read_nifti_file(file_path) 
    resized_slices = extract_and_resize_all_slices(volume)
    logging.info("Getting vasculature slices")

    predictions = []
    for idx, slice_2d in enumerate(resized_slices):
        output = predict_vasculature_on_slice_task(slice_2d)
        # predicted_slice = ((rotate_3d_image(output
        #     , angle=270, axes=(0, 1)
        # )))
        # predicted_slice = (enhance_vessel((
        #     predicted_slice
        # )))
        predicted_slice = output
        #Save_slice_as_png will deal with where the file gets saved (S3 or locally)
        file_path = save_slice_as_png(predicted_slice, f"predicted_slice_{idx}.png", userID)
        predictions.append(f"{idx}")

    return {"message": "Prediction complete.", "predicted''_slices": predictions}


#Task to generate a 3D .vtp vasvulature volume from a segmented MRA volume
@celery_app.task(name="MRA_converter")
def MRA_converter_task(file_path, vtp_file_path, isosurface_value=0.3):
    #file_path is lcoal path to MRASEG (the segmented MRA volume)
    #vtp_file_path is local output path for vtp file formate, which is needed for 3D rendering of Vasculature
    vtp_s3_key = get_S3_key_from_local_user_directory(vtp_file_path)
    mraseg_s3_key =get_S3_key_from_local_user_directory(file_path)
    if (not USE_S3 and os.path.exists(vtp_file_path)):
        new_vtp_file_path = vtp_file_path[vtp_file_path.find("/")+1:]
        return {"url": "", "file_path": f"{new_vtp_file_path}"}
    elif (USE_S3 and s3_file_exists(vtp_s3_key)):
        signed_url = get_signed_url(vtp_s3_key)
        return {"url": f"{signed_url}", "file_path":""}
    else:
        import vtk

        if USE_S3:
            
            #Download the segmented MRA volume to a temporary file for processing
            file_path = download_s3_to_tempfile(mraseg_s3_key)
            

        reader = vtk.vtkNIFTIImageReader()
        reader.SetFileName(file_path)
        reader.Update()

        # 2. Extract an isosurface using Marching Cubes
        marching_cubes = vtk.vtkMarchingCubes()
        marching_cubes.SetInputConnection(reader.GetOutputPort())
        marching_cubes.SetValue(0, isosurface_value) # Set the isosurface value
        marching_cubes.ComputeNormalsOn() # Compute normals for better rendering
        marching_cubes.Update()

        if USE_S3:
            #Create a temporary file instead of actually storing in permanent storage
            with tempfile.NamedTemporaryFile(suffix=".vtp", delete=False) as vtp_temp:
                vtp_file_path = vtp_temp.name
            
            

        # 3. Write the VTP file
        writer = vtk.vtkXMLPolyDataWriter()
        writer.SetFileName(vtp_file_path)
        writer.SetInputConnection(marching_cubes.GetOutputPort())
        writer.Write()

        if USE_S3:

            #Upload the vtp

            upload_to_s3(vtp_file_path, vtp_s3_key)

            #Get a pre-signed URL from which the vtp file can be fetched
            signed_url = get_signed_url(vtp_s3_key)

            #Clean up the temporary files which we no longer need
            clean_up_temp_file(vtp_file_path)
            clean_up_temp_file(file_path)

            #Return a standalone URL from which the vtp can be fetched
            return {"url": f"{signed_url}", "file_path":""}

        #If we are not using S3, we will not return a standalone URL, and isntead a path to the saved VTP in local storage, 
        # which the frontend will fetch using the backend domain
        new_vtp_file_path = vtp_file_path[vtp_file_path.find("/")+1:]
        logging.info(new_vtp_file_path)
        return {"url": "", "file_path": f"{new_vtp_file_path}"}