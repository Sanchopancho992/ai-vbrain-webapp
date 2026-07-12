"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import { Spin, Button , Space, message} from "antd";
import { 
  PlayCircleOutlined, 
  FullscreenOutlined, 
  FullscreenExitOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import AntdThemeProvider from "@/app/AntdThemeProvider";

//--------------------------------------------------
//This file is the component for MRA V2
//-------------------------------------------

interface SliceSliderProps {
    sliceLoading: boolean;
    setSliceLoading: (value: boolean) => void;

}

const SliceSlider = ({sliceLoading, setSliceLoading}: SliceSliderProps) => {
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [zoomed, setZoomed] = useState(false);
  const [mousePosition, setMousePosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [transform, setTransform] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [fullScreen, setFullScreen] = useState(false);
  const [sliderLoading, setSliderLoading] = useState(false);

  // Trigger the prediction process (POST request)
  async function triggerPrediction() {
    setSliceLoading(true);
    setSliderLoading(true);
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +"api/predict/", {
        method: "POST",
        credentials: 'include',
      });
      if (response.ok) {
        let result = null;
        const data = await response.json();
        const taskId = data.task_id;
        while (!result) {
          await new Promise((r) => setTimeout(r, 5000)); // wait 5s
          const statusRes = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +`api/process/result/${taskId}`, {
            credentials: 'include',
          });

          const statusData = await statusRes.json();

          if (statusData.status === "completed") {
            result = statusData.result;
            message.success(`Prediction complete. Fetching slices...`);
            await fetchAvailableSlices();
          } else {
            console.log(`Prediction pending`);
          }
        }
      
      } else {
        console.error("Error triggering prediction.");
        message.error("Failed to start prediction.");
      }
    } catch (error) {
      console.error("Error:", error);
      message.error("Error during prediction.");
    } finally {
      setSliceLoading(false);
    }
  }

  // Fetch available slices (GET request)
  async function fetchAvailableSlices() {
    setSliderLoading(true);
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +"api/slices/", {credentials: 'include'});
      
      console.log('Slices API response status:', response.status);
      
      if (!response.ok) {
        console.log('No existing slices found, need to run prediction first');
        setSliderLoading(false);
        return;
      }
      
      const data = await response.json();
      console.log('Slices API response data:', data);
      console.log('data.slices:', data.slices);
      console.log('data.s3_urls:', data.s3_urls);
      console.log('Object.keys(data):', Object.keys(data));

      if (data.slices && data.slices !== "" && data.slices.length > 0){
        //This route runs when the backend is using local file storage, and so returns paths to each slice storage in the backend disk
        console.log('Found local slices:', data.slices.length);
        
        const formattedUrls = data.slices.map((url: string) =>
          url.startsWith("/") ? `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}` +`${url.slice(1)}` : `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}` +`${url}`
        );

        setImageUrls(formattedUrls);
        setCurrentIndex(0);
      } else if (data.s3_urls && data.s3_urls !== "" && data.s3_urls.length > 0) {
        //This route runs when the backend is using S3 file storage, and so returns pre-signed URLs to the slices stored in S3
        console.log('Found S3 slices:', data.s3_urls.length);
        setImageUrls(data.s3_urls);
        setCurrentIndex(0);
      } else if (data.gcs_urls && data.gcs_urls !== "" && data.gcs_urls.length > 0) {
        //This route runs when the backend is using GCS file storage, and so returns pre-signed URLs to the slices stored in GCS
        console.log('Found GCS slices:', data.gcs_urls.length);
        setImageUrls(data.gcs_urls);
        setCurrentIndex(0);
      } else{
        console.log('No slices found in response');
        console.log('Checking for other possible keys in response...');
        console.log('Full data object:', JSON.stringify(data, null, 2));
        setImageUrls([]);
      }
    } catch (error) {
      console.error("Error fetching slices:", error);
      setImageUrls([]);
    } finally {
      setSliderLoading(false);
    }
  }

  useEffect(()=> {
    // Always try to fetch slices on component mount
    fetchAvailableSlices()
  },[])

  

  // Handle slider change
  const handleSliderChange = (event: any) => {
    setCurrentIndex(parseInt(event.target.value, 10));
  };

  // Handle zoom factor change
  const handleZoomFactorChange = (event: any) => {
    const prevZoomed = zoomed
    setZoomFactor(parseFloat(event.target.value));
    
    const key = 'unique_zoom_message';

    // Check if a message with this key is already displayed
    if (!message.hasOwnProperty(key) && !prevZoomed) {
      message.open({
        content: 'Now click on the image!',
        key,
        duration: 2, // auto-dismiss after 3 seconds,
        type: "info",
      });
    }

    };

  // Handle image click to zoom into the clicked area
  const handleImageClick = (event: any) => {
    const imageElement = event.target;
    const rect = imageElement.getBoundingClientRect();

    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    const imageWidth = rect.width;
    const imageHeight = rect.height;

    const relativeX = clickX / imageWidth;
    const relativeY = clickY / imageHeight;

    if (!zoomed) {
      const newTransformX = calculateTransform(
        relativeX,
        imageWidth,
        zoomFactor
      );
      const newTransformY = calculateTransform(
        relativeY,
        imageHeight,
        zoomFactor
      );

      setTransform({ x: newTransformX, y: newTransformY });
    } else {
      setTransform({ x: 0, y: 0 });
    }

    setMousePosition({ x: clickX, y: clickY });
    setZoomed(!zoomed);
  };

  const calculateTransform = (
    relativePosition: number,
    imageSize: number,
    zoom: number
  ) => {
    const halfImageSize = imageSize / 2;
    const newCenter = relativePosition * imageSize;
    const transform = ((newCenter - halfImageSize) * (zoom - 1)) / zoom;

    if (transform < 0)
      return Math.max(transform, halfImageSize - (imageSize * zoom) / 2);
    return Math.min(transform, halfImageSize);
  };

  const getTransformStyle = () => {
    if (!mousePosition || !zoomed) return {};

    const { x, y } = transform;

    return {
      transform: `scale(${zoomFactor}) translate(${-x}px, ${-y}px)`,
      transition: "transform 0.3s ease",
    };
  };

  return (
    <AntdThemeProvider>
    <div style={fullScreen ? styles.fullScreenContainer : styles.container}>
      {/* Action Buttons */}
        <div className="w-full bg-black/80 backdrop-blur-sm border-b border-black/20 py-4 px-5">
          <Space size="large" wrap className="w-full justify-center">
            <Button 
              type="primary" 
              size="large" 
              icon={<PlayCircleOutlined />}
              onClick={triggerPrediction}
              className="min-w-[180px]"
              loading={sliceLoading}
            >
              Predict Vasculature
            </Button>
            
            <Button 
              size="large" 
              icon={<ReloadOutlined />}
              onClick={fetchAvailableSlices}
              className="min-w-[180px]"
            >
              Refresh Slices
            </Button>
            
            <Button 
              size="large" 
              icon={fullScreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              onClick={() => setFullScreen(!fullScreen)}
              className="min-w-[140px]"
            >
              {fullScreen ? "Exit Full Screen" : "Full Screen"}
            </Button>
          </Space>
        </div>

      {sliderLoading ? (
        <div style={styles.spinner}>
          <Spin size="large" />
        </div>
      ) : !sliderLoading && imageUrls && imageUrls.length > 0 ? (
        <div style={styles.viewerContainer}>
          <div
            style={{
              ...styles.imageCard,
              ...(fullScreen ? styles.fullScreenImageCard : {}),
            }}
          >
            <div
              style={{
                ...styles.imageWrapper,
                ...(fullScreen ? styles.fullScreenImageWrapper : {}),
              }}
            >
              {/* <Image  -- had to remove Next Js image to work with S3 presigned URLS*/}
              <img
                src={`${imageUrls[currentIndex]}`} 
                alt={`Slice ${currentIndex}`}
                width={512}
                height={512}
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 512px"
                // quality={100}
                style={
                  {
                    ...styles.image,
                    ...getTransformStyle(),
                    ...(fullScreen ? styles.fullScreenImage : {}),
                  } as React.CSSProperties
                } // Explicitly casting to React.CSSProperties
                onClick={handleImageClick}
                // unoptimized
              />
            </div>
          </div>

          <input
            type="range"
            min="0"
            max={imageUrls.length - 1}
            value={currentIndex}
            onChange={handleSliderChange}
            style={styles.slider}
          />
          <p style={styles.sliceInfo}>
            Slice {currentIndex + 1} of {imageUrls.length}
          </p>

          <div style={styles.zoomControls}>
            <label htmlFor="zoomFactor" style={styles.zoomLabel}>
              Zoom Factor:{" "}
            </label>
            <input
              id="zoomFactor"
              type="number"
              value={zoomFactor}
              onChange={handleZoomFactorChange}
              min="1"
              step="0.1"
              style={styles.zoomInput}
            />
            <Button onClick={() => {setZoomed(false); setZoomFactor(0)}} icon={<ReloadOutlined />} type= "text">
              Reset Zoom
            </Button>
          </div>
        </div>
      ) : (
        <p style={styles.noImageText}>No slices available, press Predict!</p>
      )}
    </div>
    </AntdThemeProvider>
  );
};

const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    backgroundColor: "black",
    padding: "20px",
  },
  fullScreenContainer: {
    display: "flex",
    flexDirection: "column" as "column",
    alignItems: "center",
    justifyContent: "center",
    position: "fixed" as "fixed",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    backgroundColor: "black",
    zIndex: 1000,
    padding: "20px",
  },
  header: {
    fontSize: "2rem",
    fontWeight: "bold" as "bold",
    marginBottom: "20px",
    color: "#fff",
  },
  buttonContainer: {
    display: "flex",
    justifyContent: "space-around",
    width: "80%",
    marginBottom: "20px",
  },
  button: {
    backgroundColor: "#5147CE",
    color: "#fff",
    padding: "10px 20px",
    fontSize: "1rem",
    cursor: "pointer",
    border: "none",
    borderRadius: "5px",
    transition: "background-color 0.3s ease",
  },
  spinner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100px",
  },
  viewerContainer: {
    display: "flex",
    flexDirection: "column" as "column",
    alignItems: "center",
    justifyContent: "center",
    marginTop: "20px",
  },
  imageCard: {
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
    padding: "20px",
    borderRadius: "10px",
    backgroundColor: "#2B2F3A",
    marginBottom: "20px",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenImageCard: {
    width: "100%",
    height: "100%",
  },
  imageWrapper: {
    position: "relative" as "relative",
    overflow: "hidden",
    width: "350px",
    height: "350px",
  },
  fullScreenImageWrapper: {
    width: "100%", // Increase the width when in full-screen mode
    height: "100%", // Increase the height when in full-screen mode
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    cursor: "pointer",
    borderRadius: "10px",
    transition: "all 0.3s ease",
    maxWidth: "100%",
    maxHeight: "100%",
  },
  fullScreenImage: {
    maxWidth: "95%", // Increase the image size slightly in full-screen mode
    maxHeight: "95%", // Increase the image size slightly in full-screen mode
    objectFit: "contain",
  },
  slider: {
    width: "100%",
    maxWidth: "500px",
    margin: "20px 0",
  },
  sliceInfo: {
    fontSize: "1.2rem",
    color: "#A9A9A9",
  },
  noImageText: {
    fontSize: "1.2rem",
    color: "#A9A9A9",
  },
  zoomControls: {
    display: "flex",
    alignItems: "center",
    marginTop: "10px",
  },
  zoomLabel: {
    color: "#fff",
    marginRight: "10px",
  },
  zoomInput: {
    width: "60px",
    padding: "5px",
    marginRight: "10px",
    color: "black",
  },
  resetButton: {
    backgroundColor: "#FF5722",
    color: "#fff",
    padding: "5px 10px",
    fontSize: "1rem",
    cursor: "pointer",
    border: "none",
    borderRadius: "5px",
    transition: "background-color 0.3s ease",
  },
};

export default SliceSlider;
