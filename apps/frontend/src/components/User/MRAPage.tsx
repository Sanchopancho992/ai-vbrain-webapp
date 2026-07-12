"use client";
import React, { useState, useEffect, useMemo, use, useCallback } from "react";
import { Card, theme,Spin, UploadFile} from "antd";
import PapayaTest from "../viewer/NiftiViewerCompat";
import ToolBar from "../UI/toolBar";
import AntdThemeProvider from "@/app/AntdThemeProvider";
import { card } from "@nextui-org/react";
import CompareUpload from "./CompareUpload";

const { Meta } = Card;
const navHeight = 40;
const domain = process.env.DOMAIN;

const viewerHeight = "600px";
const squeezedViewerHeight = "425px"
const viewerWidth = "100%";

const generateUniqueId = (file:string) => file

//----------------------
//This is the component for the MRA V3 page
//-------------------------------------------

//Add a typescript interface
interface MRAPageProps {
    onDeleteAction: () => void;
    onPredictAction: (fileType:string) => void,
    onVascAction: () => void,
    predictLoading: {[key: string]: boolean;},
    imageUrls: {[key: string]: string | null},
    vascLoading: boolean,
    loading: { [key: string]: boolean; },
    GTimageUrls:{[key: string]: string | null},
    GTFileList: { [key: string]: UploadFile[]},
    GTloading: { [key: string]: boolean},
    GTprocessing: { [key: string]: boolean},
    selectedFile: string,
    fileTypeMap: {[key: string]: string},
    handleDeleteGTAction: (file:string) => void,
    generateUniqueIdAction: (label: string)=> string ,
    viewerHeight: string,
    HalfViewerWidth: string,
    handleGroundTruthUploadAction: (info: any, fileType:string) => void,
    handleGTProcessAction: (fileType:string) => void,
    uploadGTToBackendAction: (options: any, fileType:string) => void,
    showCompare: boolean,
    handleCompareAction: () => void;

}

export default function MRAPage({onDeleteAction, onPredictAction, onVascAction, predictLoading, imageUrls, vascLoading, loading, GTimageUrls, GTFileList, GTloading, GTprocessing, selectedFile, fileTypeMap, handleDeleteGTAction,generateUniqueIdAction, viewerHeight, HalfViewerWidth, handleGroundTruthUploadAction, handleGTProcessAction, uploadGTToBackendAction, showCompare, handleCompareAction}:MRAPageProps) {
    const fileType = "MRA"
    const [imageRotation, setImageRotation] = useState(0); //handles the rotation of images when swap views is pressed
    const [twoDImageUrls, setTwoDImageUrls] = useState<{ [key: string]: string  }>({
        X: "",
        Y: "", 
        Z: "",
      });
    const [loading2D, setLoading2D] = useState<{ [key: string]: boolean }>({
    X: true,
    Y: true, 
    Z: true,
    });

    const cardTitles = ["Z", "X", "Y"];

    const handleRotateImages = () => {
      if (!showCompare){
        setImageRotation((prev) => (prev + 1) % 3);
      }
      // The old Papaya per-container rotateViews() call is gone; the Cornerstone
      // MPR viewer already shows axial/sagittal/coronal simultaneously.
    };


    const {
        token: { colorBgContainer, borderRadiusLG },
      } = theme.useToken();


    const fetch2DMRAImage = async (image_axis: string) => {
        if (twoDImageUrls[image_axis]) {
          setLoading2D((prev) => ({ ...prev, [image_axis]: false }));
          return;
        } else{
          setLoading2D((prev) => ({ ...prev, [image_axis]: true }));

        }

        try {
        const response = await fetch(
            process.env.NEXT_PUBLIC_DOMAIN +`api/scanner/displayrooms/get-2DMRAImage?image_axis=${image_axis}`,
            {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: 'include',
            }
        );
        if (response.ok) {
            const { url } = await response.json();

            setTwoDImageUrls((prev) => ({ ...prev, [image_axis]: url }));
            
        } else {
            console.error(`Failed to fetch 2D image for axis ${image_axis}`);
        }
        } catch (error) {
        console.error(`Error fetching 2D image for axis ${image_axis}:`, error);
        } finally {
          setLoading2D((prev) => ({ ...prev, [image_axis]: false }));
        }
    };


    useEffect (() => {
        cardTitles.forEach((image_axis) => {fetch2DMRAImage(image_axis)})
    },[imageUrls])
    

    const getRotatedCards = () => {
    const cards = [
      // Square card - X axis
      <Card
        key={`z-${twoDImageUrls["Z"] || 'placeholder'}`}
        hoverable
        cover={
          <div className="aspect-square w-full overflow-hidden">
            {loading2D["Z"]  ? (
                <div className = "absolute inset-0 flex items-center justify-center">
                    <Spin size ="large"/>
                </div>


            ): twoDImageUrls["Z"] ? (
            <img
              alt="Z-axis"
              src={twoDImageUrls["Z"]}
              className="w-full h-full object-cover"
              key={twoDImageUrls["Z"]} // Force image re-render when URL changes
            />
            ) : (
              <div className="flex justify-center items-center h-full text-white">
                No image available.
              </div>
              
            )
            }
          </div>
        }
        className="w-full overflow-hidden"
        styles={{ body: { padding: '8px 16px' } }}
      >
        <Meta
          title={<span className="text-sm font-medium">Z</span>}
        />
      </Card>,
      // First rectangular card - Y axis
      <Card
        key={`x-${twoDImageUrls["X"] || 'placeholder'}`}
        hoverable
        cover={
          <div className="w-full overflow-hidden" style={{ aspectRatio: '4/1' }}>
            {loading2D["X"]  ? (
                <div className = "absolute inset-0 flex items-center justify-center">
                    <Spin size ="large"/>
                </div>


            ): twoDImageUrls["X"] ? (
            <img
              alt="X-axis"
              src={twoDImageUrls["X"]}
              className="w-full h-full object-cover"
              key={twoDImageUrls["X"]} // Force image re-render when URL changes
            />
            ) : (
              <div className="flex justify-center items-center h-full text-white">
                No image available.
              </div>
              
            )}
          </div>
        }
        className="w-full overflow-hidden"
        styles={{ body: { padding: '6px 12px' } }}
      >
        <Meta
          title={<span className="text-xs font-medium">X</span>}
        />
      </Card>,
      // Second rectangular card - Z axis
      <Card
        key={`y-${twoDImageUrls["Y"] || 'placeholder'}`}
        hoverable
        cover={
          <div className="w-full overflow-hidden" style={{ aspectRatio: '4/1' }}>
            {loading2D["Y"]  ? (
                <div className = "absolute inset-0 flex items-center justify-center">
                    <Spin size ="large"/>
                </div>


            ): twoDImageUrls["Y"] ? (
            <img
              alt="Y-axis"
              src={twoDImageUrls["Y"]}
              className="w-full h-full object-cover"
              key={twoDImageUrls["Y"]} // Force image re-render when URL changes
            />
            ) : (
              <div className="flex justify-center items-center h-full text-white">
                No image available.
              </div>
              
            )}
          </div>
        }
        className="w-full overflow-hidden"
        styles={{ body: { padding: '6px 12px' } }}
      >
        <Meta
          title={<span className="text-xs font-medium">Y</span>}
        />
      </Card>
    ];

    // Rotate the cards array based on current rotation
    const rotatedCards = [...cards];
    for (let i = 0; i < imageRotation; i++) {
      rotatedCards.unshift(rotatedCards.pop()!);
    }
    return rotatedCards;
  };

  const onPredict = async() => {
    await onPredictAction(fileType);
    setLoading2D((prev) => ({ ...prev, ["X"]: true }));
    setLoading2D((prev) => ({ ...prev, ["Y"]: true }));
    setLoading2D((prev) => ({ ...prev, ["zS"]: true }));

  }
    
    return (
    <AntdThemeProvider>
        <div className="flex flex-col items-start max-w-6xl w-full mt-4 p-4 ">
            <div className="pb-6 w-full flex justify-center">
              <ToolBar
                onDelete={onDeleteAction}
                onPredict={onPredict}
                fileType={fileType}
                handleVasculature={onVascAction}
                predictLoading={predictLoading}
                onRotateAction={handleRotateImages}
                vascLoading = {vascLoading}
                type={"MRA"}
                onCompare={() => {setImageRotation(0);handleCompareAction()}}
              />
            </div>

            <div className="w-full mt-8">
              {!showCompare && (
                //If not in compare mode, we show the three 2D images around the scan
                <div className="grid grid-cols-1 grid grid-cols-1 lg:grid-cols-9  gap-6">
                {/* Left position - First rotated card */}
                <div style ={{height: squeezedViewerHeight}} key={`left-${imageRotation}`} className="flex flex-col lg:col-span-3 content-center justify-center">

                <div className ="w-full h-full  content-center"> 
                  {getRotatedCards()[0]}
                </div>
            
                </div>

                {/* Center - Papaya Viewer */}
                <div className="flex flex-col flex-grow h-auto lg:col-span-4">
                  <div className="flex flex-col items-center justify-start">
                    <h3 className="text-white mb-4 font-bold">{"MRA"}</h3>
                    <div
                      className="viewer-container"
                      style={{
                        margin: "0 auto",
                      }}
                    >
                      {imageUrls[fileType] ? (
                        <PapayaTest
                          imageUrl={imageUrls[fileType]}
                          containerId={generateUniqueId(`viewer-${fileType}`)}
                          height={viewerHeight}
                          width={viewerWidth}
                        />
                      ) : loading[fileType] ? (
                        <div className="flex justify-center items-center h-full">
                          <Spin size="large" />
                        </div>
                      ) : ( 
                        <div className="flex justify-center items-center text-center h-full text-white">
                          No prediction available.
                          Please press Predict.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right position - Remaining cards stacked */}
                <div key={`right-${imageRotation}`} style ={{height: squeezedViewerHeight}}  className="flex  flex-col space-y-4 lg:col-span-2 justify-between py-8">
                  {getRotatedCards().slice(1).map((rightCard, rightIndex) => (
                    <div key={`right-card-${rightIndex}`} className="scale-100 origin-top-left">{rightCard}</div>
                  ))}
                </div>
              </div>)}

              {showCompare && (
                //If in compare mode, we only show the main scan and the ground truth upload component
                <div className="flex flex-col flex-grow h-auto ">
                  <div className={`flex flex-col lg:flex-row gap-4 lg:gap-8 items-center justify-start`}>
                
                    {/* Main Viewer Section */}
                    <div className={ `w-1/2 flex flex-col items-center`}>
                      <h3 className="text-white mb-4 font-bold">
                        {"MRA"}
                      </h3>
                      <div
                        className="viewer-container"
                        style={{
                          margin: "0 auto",
                        }}
                      >
                        {imageUrls[fileType] ? (
                          <PapayaTest
                            imageUrl={imageUrls[fileType]}
                            containerId={generateUniqueId(`viewer-${fileType}`)}
                            height={viewerHeight}
                            width={HalfViewerWidth}
                            //width = {viewerWidth}
                          />
                        ) : loading[fileType] ? (
                          <div className="flex justify-center items-center h-full">
                            <Spin size="large" />
                          </div>
                        ) : ( 
                          <div className="flex justify-center items-center text-center h-full text-white">
                            No prediction has been generated for {"MRA"}. <br/>
                            Press Predict on the toolbar above.
                          </div>
                        )}
                      </div>
                    </div>
    
                    {/* Ground Truth Section */}
                    {showCompare && (<CompareUpload GTimageUrls={GTimageUrls} GTFileList={GTFileList} GTloading={GTloading} GTprocessing = {GTprocessing} fileTypeMap={fileTypeMap} selectedFile={selectedFile} handleDeleteGTAction={handleDeleteGTAction} generateUniqueIdAction={generateUniqueIdAction} viewerHeight={viewerHeight} HalfViewerWidth={HalfViewerWidth} handleGroundTruthUploadAction={handleGroundTruthUploadAction} handleGTProcessAction={handleGTProcessAction} uploadGTToBackendAction={uploadGTToBackendAction}/>)}
                  </div>
                </div>
              )}
            </div>
          </div>

    </AntdThemeProvider>
    );
}