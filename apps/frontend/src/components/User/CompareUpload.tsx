"use client"
import { DeleteOutlined, FolderAddOutlined } from "@ant-design/icons"
import { Button, Upload, UploadFile, Spin } from "antd"
import PapayaTest from "../viewer/NiftiViewerCompat"

interface CompareUploadProps {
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

}

// This component is what shows on the right hand side of the screen when the compare button is pressed.
// It allows users to upload a ground truth, process it an then fetch it for comparison.

export default function CompareUpload ({GTimageUrls, GTFileList, GTloading, GTprocessing, selectedFile, fileTypeMap, handleDeleteGTAction,generateUniqueIdAction, viewerHeight, HalfViewerWidth, handleGroundTruthUploadAction, handleGTProcessAction, uploadGTToBackendAction}: CompareUploadProps) {
    const fileType = fileTypeMap[selectedFile]
    return(
        
            <div className="w-1/2 flex flex-col items-center">
                {GTprocessing[fileType] || GTloading[fileType] ? (
                    <div className="flex flex-col items-center justify-center" style={{ height: `${viewerHeight}px` }}>
                        <Spin size="large" />
                        <p className="text-white mt-4">
                            {GTprocessing[fileType] ? "Processing Ground Truth..." : "Loading Ground Truth..."}
                        </p>
                    </div>
                ) : GTimageUrls[fileType] ? (
                    <>
                    <div className="flex items-center gap-2 mb-4">
                        <h3 className="text-white font-bold">
                        Ground Truth
                        </h3>
                        <Button
                        onClick={() => {handleDeleteGTAction(fileType)}}
                        type="text"
                        size="small"
                        icon={<DeleteOutlined />}
                        danger
                        title="Delete Ground Truth"
                        />
                    </div>
                    <div
                        className="viewer-container"
                        style={{
                        margin: "0 auto",
                        }}
                    >
                        <PapayaTest
                        imageUrl={GTimageUrls[fileType]}
                        containerId={generateUniqueIdAction(`GT-viewer-${fileType}`)}
                        height={viewerHeight}
                        width={HalfViewerWidth}
                        />
                    </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center" style={{ height: `${viewerHeight + 16}px` }}>
                    
                    <h3 className="text-white mb-4 font-bold">
                        Upload Ground Truth Please
                    </h3>
                    <div className="w-full flex justify-center items-start flex-grow">
                      <div className="w-full max-w-md">
                        <Upload.Dragger
          
                        customRequest={(options:any) => uploadGTToBackendAction(options, fileType)}
                        multiple={false}
                        maxCount={1}
                        withCredentials={true}
                        onChange={(info)=>handleGroundTruthUploadAction(info,fileType)}
                        onRemove={() => handleDeleteGTAction(fileType)}
                        className="w-full max-w-md"
                        style= {{ color: "white", marginBottom: "0px" }}
                        // defaultFileList={GTFileList[fileType]}
                        fileList={GTFileList[fileType] || []}
                        accept=".nii, .nii.gz"
                        showUploadList={{
                            showDownloadIcon: false,
                            showRemoveIcon: !GTprocessing[fileType] && !GTloading[fileType],
                            showPreviewIcon: false
                          }}
                        >
                        <div className = "flex flex-col justify-center content-center">
                        <p className="ant-upload-drag-icon">
                            <FolderAddOutlined style = {{color: "var(--accent)"}} />
                        </p>
                        <p>
                            Upload a ground truth {fileType} to compare to the prediction.
                        </p>

                        </div>
                        </Upload.Dragger>
                      </div>
                    </div>

                    <Button 
                        onClick={() => handleGTProcessAction(fileType)} 
                        loading={GTloading[fileType] || GTprocessing[fileType]} 
                        type="primary" 
                        className="mt-4"
                        disabled={!GTFileList[fileType] || GTFileList[fileType].length === 0 || GTFileList[fileType].some(f => f.status === 'uploading' || f.status === 'error')}
                    > 
                        {GTprocessing[fileType] ? "Processing..." : GTloading[fileType] ? "Loading..." : "Process"} 
                    </Button>
                    </div>
                )}
            </div>

    )
}
