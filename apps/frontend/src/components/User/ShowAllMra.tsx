"use client";
import React, { useState, useEffect } from "react";
import { Card, CardBody, Divider, CardFooter } from "@nextui-org/react";
import { Spin, Button } from "antd";
import PapayaTest from "../viewer/NiftiViewerCompat"; // Cornerstone3D-backed drop-in replacement for the old Papaya viewer

//------------------------------------------
//This component works and was used initially to show MRAV1 and V2 together on a single page
//It is not currently being used in the app, but could be updated to add in MRA V3, making a show-all-like component for the MRA images.
//-------------------------------------------------

const ShowThree = () => {
  const [imageUrls, setImageUrls] = useState<{ [key: string]: string | null }>({
    V1: null,
    V1m: null,
  });

  const [loading, setLoading] = useState<{ [key: string]: boolean }>({
    V1: true,
    V1m: true,
  });

  const [slices, setSlices] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sliceLoading, setSliceLoading] = useState(false);

  const fileTypeMap: { [key: string]: string } = {
    V1: "MRASAG_RAW",
    V1m: "MRASAG_MODIFIED",
  };

  useEffect(() => {
    fetchNiftiImage("V1");
    fetchNiftiImage("V1m");
    fetchAvailableSlices();
  }, []);

  const fetchNiftiImage = async (fileType: string) => {
    setLoading((prev) => ({ ...prev, [fileType]: true }));
    try {
      const response = await fetch(
        process.env.NEXT_PUBLIC_DOMAIN +`api/scanner/displayrooms/get-nifti?file_type=${fileTypeMap[fileType]}`,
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
        setImageUrls((prev) => ({ ...prev, [fileType]: url }));
      } else {
        console.error(`Failed to fetch NIfTI image for ${fileType}`);
      }
    } catch (error) {
      console.error(`Error fetching NIfTI image for ${fileType}:`, error);
    } finally {
      setLoading((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  const fetchAvailableSlices = async () => {
    setSliceLoading(true);
    try {
      const response = await fetch(process.env.NEXT_PUBLIC_DOMAIN +"api/slices/", {credentials:'include'});
      const data = await response.json();

      const formattedUrls = data.slices.map((url: string) =>
        url.startsWith("/") ? url : `/${url}`
      );

      setSlices(formattedUrls);
    } catch (error) {
      console.error("Error fetching slices:", error);
    } finally {
      setSliceLoading(false);
    }
  };

  const handleSliderChange = (event: any) => {
    setCurrentIndex(parseInt(event.target.value, 10));
  };

  const handleRefresh = () => {
    // Reload the entire page
    window.location.reload();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#212D48]">
      <h2 className="text-white text-3xl mb-8">Show V1, V1m, and V2</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {/* V1 and V1m */}
        {["V1", "V1m"].map((key) => (
          <div key={key} className="flex flex-col items-center">
            <Card
              style={{
                backgroundColor: "#2B2F3A",
                color: "#fff",
                width: "100%",
                maxWidth: "400px",
                borderRadius: "12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
              }}
            >
              <CardBody>
                <h3 className="text-white text-2xl mb-4">
                  {key === "V1" ? "V1 (MRASAG_RAW)" : "V1m (MRASAG_MODIFIED)"}
                </h3>
                <div
                  className="viewer-container"
                  style={{
                    height: "400px",
                    width: "100%",
                    margin: "0 auto",
                  }}
                >
                  {loading[key] ? (
                    <div className="flex justify-center items-center h-full">
                      <Spin size="large" />
                    </div>
                  ) : (
                    imageUrls[key] && (
                      <PapayaTest
                        imageUrl={imageUrls[key]}
                        containerId={`viewer-${key}`} // Use `viewer-V1` and `viewer-V1m`
                        singleViewOnly={true} // Disable orthogonal views
                      />
                    )
                  )}
                </div>
              </CardBody>
              <Divider style={{ backgroundColor: "#444" }} />
              <CardFooter>
                <h4 className="text-white text-lg">
                  MRI Scan: {key === "V1" ? "V1 (RAW)" : "V1m (Modified)"}
                </h4>
              </CardFooter>
            </Card>
          </div>
        ))}

        {/* V2 */}
        <div className="flex flex-col items-center">
          <Card
            style={{
              backgroundColor: "#2B2F3A",
              color: "#fff",
              width: "100%",
              maxWidth: "400px",
              borderRadius: "12px",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
            }}
          >
            <CardBody>
              <h3 className="text-white text-2xl mb-4">V2 (2D Slicing)</h3>
              <div className="viewer-container" style={{ height: "400px" }}>
                {sliceLoading ? (
                  <div className="flex justify-center items-center h-full">
                    <Spin size="large" />
                  </div>
                ) : (
                  slices.length > 0 && (
                    <div>
                      <img
                        src={`${process.env.NEXT_PUBLIC_DOMAIN}` +`${slices[currentIndex].slice(1)}`} //this needs changing to use domain env variable
                        alt={`Slice ${currentIndex}`}
                        style={{
                          width: "100%",
                          height: "auto",
                          borderRadius: "10px",
                        }}
                      />
                      <input
                        type="range"
                        min="0"
                        max={slices.length - 1}
                        value={currentIndex}
                        onChange={handleSliderChange}
                        style={{ width: "100%", marginTop: "10px" }}
                      />
                      <p className="text-white text-center mt-2">
                        Slice {currentIndex + 1} of {slices.length}
                      </p>
                    </div>
                  )
                )}
              </div>
            </CardBody>
            <Divider style={{ backgroundColor: "#444" }} />
            <CardFooter>
              <h4 className="text-white text-lg">MRI Scan: V2 (2D View)</h4>
            </CardFooter>
          </Card>
        </div>
      </div>

      {/* Refresh Button */}
      <Button
        className="mt-8"
        onClick={handleRefresh}
        style={{ background: "#5147CE", color: "white" }}
      >
        Refresh Page
      </Button>
    </div>
  );
};

export default ShowThree;