import React, { useState, useEffect } from "react";
import { Card, CardBody, CardFooter, Divider } from "@nextui-org/react";
import { Spin, Button } from "antd";
import PapayaTest from "../viewer/NiftiViewerCompat"; // Cornerstone3D-backed drop-in replacement for the old Papaya viewer
import AntdThemeProvider from "@/app/AntdThemeProvider";

//----------------------
//This is the code for the ShowAll page
//In future, it might be better if it inherited imageURLs form userDisplay to avoid fetching new blobs of the same images, which would save browser memory
//----------------------------

const ShowAll = () => {
  const [imageUrls, setImageUrls] = useState<{ [key: string]: string | null }>({
    T1: null,
    MRA: null, //New MRA Nifti return
    T2: null,
    FLAIR: null,
    PD: null,
    SWI: null,
    DWI: null,
    ADC: null,
    
  });

  const [loading, setLoading] = useState<{ [key: string]: boolean }>({
    T1: true,
    MRA: true,
    T2: true,
    FLAIR: true,
    PD: true,
    SWI: true,
    DWI: true,
    ADC: true, //New MRA Nifti return
  });

  useEffect(() => {
    // Fetch all image types at once when the page loads
    fetchAllImages();
    
    //clean up logic to save browser memory by removing blobs from memory that we are going to fetch again when this child is created 
    return () => {
      for (const [filename, url] of Object.entries(imageUrls)) {

        if (url) {
          URL.revokeObjectURL(url);
          
        }
        console.log(`Revoked blob URL for ${filename}`);
    }


    }
  }, []);

  const fetchAllImages = () => {
    //const fileTypes = ["CT","T1", "T2", "PD", "MRASAG", "DWI", "Flair", "SWI"]; // Original file type names
    const fileTypes = ["T1", "MRA", "T2","FLAIR", "PD","SWI", "DWI",   "ADC" ]; 
    fileTypes.forEach((fileType) => {
      fetchNiftiImage(fileType);
    });
  };

  const fetchNiftiImage = async (fileType: string) => {
    setLoading((prev) => ({ ...prev, [fileType]: true }));
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/scanner/displayrooms/get-nifti?file_type=${fileType}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: 'include',
        }
      );

      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        // Map MRASAG to V1 for display purposes
        const displayKey = fileType === "MRASAG" ? "V1" : fileType;

        setImageUrls((prev) => ({ ...prev, [displayKey]: url }));
      } else {
        console.error("Failed to fetch NIfTI image");
      }
    } catch (error) {
      console.error("Error fetching NIfTI image:", error);
    } finally {
      const displayKey = fileType === "MRASAG" ? "V1" : fileType;

      setLoading((prev) => ({ ...prev, [displayKey]: false }));
    }
  };

  //This funtion is the start of work on a downlaod button for the predictions, however right now the nifti only downloads correctly for T1
  // const handleDownload = async () => {
  //   Object.entries(imageUrls).forEach(([filename, url]) => {
  //     if (!url) return;

  //     // Create a temporary anchor element
  //     const link = document.createElement('a');
  //     link.href = url;
  //     link.download = filename + ".nii.gz"; // Suggests filename to browser
  //     document.body.appendChild(link);
  //     link.click();
  //     document.body.removeChild(link);
  //   });
  // };


  /**
   * Force a full page reload on button click
   */
  const handleRefreshImages = () => {
    //window.location.reload(); // Full page reload
    const fileTypes = ["T1", "MRA", "T2","FLAIR", "PD","SWI", "DWI",   "ADC" ]; 
    fileTypes.forEach((fileType) => {
      setLoading((prev) => ({ ...prev, [fileType]: true }));  //this is essential to force an unmount of the old viewer containers so that they are destroyed and re-initialised
    });
    fetchAllImages()
  };

  return (
    <AntdThemeProvider>
    <div className="flex flex-col items-center justify-center min-h-screen bg-black">
      <h2 className="text-white text-3xl mb-8">All Generated Predictions</h2>

      {/* Grid with two items per row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {["T1", "MRA", "T2","FLAIR", "PD","SWI", "DWI",   "ADC" ].map((fileType) => ( 
          <div key={fileType} className="flex flex-col items-center">
            <Card
              style={{
                backgroundColor: "#000",
                color: "#fff",
                width: "300px", // Fixed width
                borderRadius: "12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                marginBottom: "4px",
                overflow: "hidden", // Prevent scrollbars
              }}
            >
              <CardBody>
                <h3 className="text-white text-center text-base mb-2">{fileType}</h3>
                <div
                  className="viewer-container"
                  style={{
                    height: "250px", // Fixed height
                    width: "250px", // Fixed width
                    maxWidth: "250px",
                    margin: "0 auto", // Center the viewer
                    overflow: "hidden", // Prevent scrollbars
                    padding: "0", // Prevent padding issues
                    border: "none", // Remove borders
                  }}
                >
                  {/* Show a loading spinner while fetching the image */}
                  {loading[fileType] ? (
                    <div className="flex justify-center items-center h-full">
                      <Spin size="large" />
                    </div>
                  ) : (
                    imageUrls[fileType] && (
                      <PapayaTest
                        imageUrl={imageUrls[fileType]}
                        containerId={`all-viewer-${fileType}`}
                        singleViewOnly={true} // Disable orthogonal views for all scans
                        height="250px" // Pass strict height to PapayaTest
                        width="250px" // Pass strict width to PapayaTest
                      />
                    )
                  )}
                </div>
              </CardBody>
            </Card>
          </div>
        ))}
      </div>

      <Button
      type = "primary"
        className="mt-8"
        onClick={handleRefreshImages}
      >
        Refresh Images
      </Button>
      {/* <Button
      type = "primary"
        className="mt-8"
        onClick={handleDownload}
      >
        Download Predicted Volumes
      </Button> */}
    </div>
    </AntdThemeProvider>
  );
};

export default ShowAll;