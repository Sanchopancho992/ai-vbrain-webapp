"use client";
import React, { useState, useEffect, useMemo, use, useCallback } from "react";
import {
  DesktopOutlined,
  FileOutlined,
  PieChartOutlined,
  TeamOutlined,
  ArrowLeftOutlined,
  UploadOutlined,
  FormOutlined,
  EyeOutlined,
  SettingOutlined,
  LogoutOutlined,
  RobotOutlined,
  DeleteOutlined,
  ArrowRightOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Breadcrumb, Layout, Menu, theme, Spin, Button, message , Upload, UploadProps, Modal} from "antd";
import { useRouter } from "next/navigation";
import PapayaTest from "../viewer/NiftiViewerCompat";
import SliceSlider from "./User2D"; // Import the SliceSlider component
import ShowAll from "./ShowAll";
import ShowThree from "./ShowAllMra";
import AntdThemeProvider from "../../app/AntdThemeProvider";
import UserCards from "./UserNiftiInput";
import type {UploadFile} from "antd";
import ToolBar from "../UI/toolBar";
import MRAPage from "./MRAPage";
import CompareUpload from "./CompareUpload";
import { Admin } from "./Admin";
import UnderMaintance from "./UnderMaintance";
import { useTokenRefresh } from "../../hooks/useTokenRefresh";

//----------------------------------------------------------------------------------------------
// MAIN FILE
//--------------------------------------------------------------------------------------------
//This file controls the main scanner user interface.
//It changes what is rendered based on which file is selected in the side menu.
//It stores core state and functions and passes these down to child components
//-----------------------------------------------------------------------------------------------------

const { Content, Sider } = Layout;
const navHeight = 40;
const domain = process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/';

const allAvailableFiles = [
      {key: "CT", label: "CT"}, //placeholder tab to check different navigations work - CURRENTLY NOT CONNECTED TO ANY BACKEND; CT BACKEND WAS PREVIOUSLY DONE IN USERDISPLAYCT
      { key: "10", label: "T1" },
      { key: "23", label: "MRA", children: [
        { key: "V1", label: "Version 1" },
        // { key: "V1m", label: "V1m" },
        { key: "V2", label: "Version 2" },
        {key: "22", label: "Version 3"},
      ] }, //New MRA page
      { key: "12", label: "T2" },
      { key: "21", label: "FLAIR" },
      { key: "11", label: "PD" },
      { key: "13", label: "SWI" },
      { key: "19", label: "DWI" },
      { key: "20", label: "ADC" }
];

const CTAvailableFiles = allAvailableFiles.filter((e) => ["CT", "10", "12"].includes(e.key)) //used to filter Menu display based on file type
const MRIAvailableFiles = allAvailableFiles.filter((e) => e.key != "CT")

//Generate the items to display in the side menu:
function generateItems(subset: string, showHiddenItems:boolean) {
  let childFiles = allAvailableFiles
  if (subset == "MRI"){
    childFiles = MRIAvailableFiles

  }
  if (subset == "CT"){
    childFiles = CTAvailableFiles

  }
  return ([
    {
      key: "upload",
      icon: <UploadOutlined />,
      label: "Upload",
    },
    ...(!showHiddenItems ? [
      {
        key: "skip",
        icon: <ArrowRightOutlined />,
        label: "Skip",
      },
    ] : []),
    

    ...(showHiddenItems ? [
      {
      key: "sub3",
      icon: <RobotOutlined />,
      label: "AI Predictions",
      children: childFiles,
    },
    {
      key: "17",
      icon: <EyeOutlined/>,
      label: "Show All",
    },
    // {
    //   key: "report",
    //   icon: <FormOutlined/>,
    //   label: "Report",
    //   disabled: true,
    // },
    ] : []),
    
    // {
    //   key: "settings",
    //   icon: <SettingOutlined/>,
    //   label: "Settings",
    //   disabled: true,
    // },
    {
      key: "delete",
      icon: <DeleteOutlined/>,
      label: "Delete",
      disabled: false,
    },
        {
      key: "admin",
      icon: <UserOutlined/>,
      label: "Admin",
      disabled: false,
    },
    {
      key: "logout",
      icon: <LogoutOutlined/>,
      label: "Log Out",
      disabled: false,
    },
  ]
  )

};



const App = () => {
  useTokenRefresh() // Auto-refresh tokens every 15 minutes
  const [collapsed, setCollapsed] = useState(false); //state for whether the side menu is collapsed or not (I think)
  const [selectedFile, setSelectedFile] = useState<string>("upload"); //State for which file is selected in the side menu
  const [showSlider, setShowSlider] = useState(false); //Honestly I am kinda unsure what this does -- was there from previous programmer, worth testing to see its effect
  const [isCTUploaded, setIsCTUploaded] = useState<boolean>(false); // State to determine whether the user is uploading a CT or an MRI
  const [uploadedFileList, setUploadedFileList] = useState<UploadFile[]>([]); //State to track the list of files which have been uplaoded and should be displayed beneath the upload box
  const [processingComplete, setProcessingComplete] = useState(false);
  const [uploadStage, setUploadStage] = useState(0); //keeps track of whether the user is on stage 1 or 2 of the upload screen
  const [vasculatureURL, setVasculatureURL] = useState<string>("https://raw.githubusercontent.com/Sanchopancho992/test/main/uploads/output.vtp")//This was an old example file used for demonstrating 3d vasculature rendering, but this state isn't relied upon now. See handleVasculature.
  //Below are the core URLs of blobs of the scans/predictions which have been fetched and are ready to display
  const [imageUrls, setImageUrls] = useState<{ [key: string]: string | null }>({
    T1: null,
    MRA: null, //New MRA Nifti return
    T2: null,
    PD: null,
    SWI: null,
    MRASAG_RAW: null,
    MRASAG_MODIFIED: null,
    DWI: null,
    ADC: null,
    FLAIR: null,
  });
  //loading is true if a file is being fetched from the backend
  const [loading, setLoading] = useState<{ [key: string]: boolean }>({
    T1: true,
    MRA: true, 
    T2: true,
    PD: true,
    SWI: true,
    MRASAG_RAW: true,
    MRASAG_MODIFIED: true,
    DWI: true,
    ADC: true,
    FLAIR: true,
  });

  //URLS for ground truth volumes
  const [GTimageUrls, setGTImageUrls] = useState<{ [key: string]: string | null }>({
    T1: null,
    MRA: null, 
    T2: null,
    PD: null,
    SWI: null,
    DWI: null,
    ADC: null,
    FLAIR: null,
  });

  //GTloading is true while we are fetching an existing ground truth volume from the backend i.e. during fetchGTImage
  const [GTloading, setGTLoading] = useState<{ [key: string]: boolean }>({
    T1: false,
    MRA: false, 
    T2: false,
    PD: false,
    SWI: false,
    DWI: false,
    ADC: false,
    FLAIR: false,
  });

  //GT processing is true while we are running handleGTProcess
  const [GTprocessing, setGTprocessing] = useState<{ [key: string]: boolean }>({
    T1: false,
    MRA: false, 
    T2: false,
    PD: false,
    SWI: false,
    DWI: false,
    ADC: false,
    FLAIR: false,
  });

  const [GTFileList, setGTUploadedFileList] = useState<Record<string, any[]>>({}); //State to allow us to display a different file beneath the ground truth uplaod box depending on which scan type has been selected
  const [compareMode, setCompareMode] = useState(false); //tracks whether compare mode is active

  const [vascLoading, setVascLoading] = useState(false); //State to track whether the 3D MRA prediction is loading

  const [lesionPrediction, setLesionPrediction] = useState<string | null>(null);
  const [secondaryLesionPrediction, setSecondaryLesionPrediction] = useState<
    string | null
  >(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [sliceLoading, setSliceLoading] = useState(false); //State to track whether the 2D slice viewer in MRA V2 is loading
  const [predictLoading, setPredictLoading] = useState<{ //State to track whether a prediction is running
    [key: string]: boolean;
  }>({
    T1: false, // Added T1 here for prediction loading
    MRA: false, //New MRA prediction page
    T2: false,
    PD: false,
    SWI: false,
    MRASAG_RAW: false,
    MRASAG_MODIFIED: false,
    DWI: false,
    ADC: false,
    FLAIR: false,
  });


  const [showHiddenItems, setShowHiddenItems] = useState(false); //State to control whether the AI prediction menu items should be displayed


  const [filteredMenuItems, setFilteredMenuItems] = useState(generateItems("all", showHiddenItems)); //state for keeping track of what should be shown in Menu

  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  //----------------------------
  //end of state definitions
  //----------------------------



  const router = useRouter();

  //Run this use effect once to authenticate the user when the scanner page is opened, and clean up memory when the scanner page is unmounted
  useEffect(() => {
    //Authentication to run on mount
    const validate = async () => {
      const res = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/auth/me', {
        credentials: 'include',
      })

      if (!res.ok) {
        router.push('/login') // Redirect if not authenticated
      }
    }

    validate()

    //clean up logic to save browser memory by removing blobs from memory on unmount
    return () => {
      for (const [filename, url] of Object.entries(imageUrls)) {

        if (url) {
          URL.revokeObjectURL(url);
          
        }
        console.log(`Revoked blob URL for ${filename}`);
      }
      for (const [filename, url] of Object.entries(GTimageUrls)) {

        if (url) {
          URL.revokeObjectURL(url);
          
        }
        console.log(`Revoked GT blob URL for ${filename}`);
      }

    }
  }, [])

  //This use effect controls the fetching of nifti volumes as we switch file type
  useEffect(() => {
    if (selectedFile === "16") {
      setShowSlider(true);
      fetchNiftiImage("MRASAG");
      return;
    }
    if (selectedFile === "17") {
      setShowSlider(false); // Hide the slider for the "Show All" view
      return;
    }
    setShowSlider(false);

    const fileTypeMap: { [key: string]: string } = {
      "10": "T1",
      "22": "MRA",
      "12": "T2",
      "11": "PD",
      "13": "SWI",
      "15": "MRASAG",
      "19": "DWI",
      "20": "ADC",
      "21": "FLAIR",
      V1: "MRASAG_RAW",
      V1m: "MRASAG_MODIFIED",
    };

    if (selectedFile === "V1") {
      fetchNiftiImage("MRASAG_RAW");
      fetchNiftiImage("MRASAG_MODIFIED");
      return;
    }
    const fileType = fileTypeMap[selectedFile];
    if (fileType) {
      fetchNiftiImage(fileType);
      
    }
  }, [selectedFile]); 

  //This use effect controls the fetching of Ground truth volumes as compareMode is changed or the fileType changes
  useEffect(() => {

    setShowSlider(false);

    const fileTypeMap: { [key: string]: string } = {
      "10": "T1",
      "22": "MRA",
      "12": "T2",
      "11": "PD",
      "13": "SWI",
      "15": "MRASAG",
      "19": "DWI",
      "20": "ADC",
      "21": "FLAIR",
      V1: "MRASAG_RAW",
      V1m: "MRASAG_MODIFIED",
    };

    if (selectedFile === "V1" || selectedFile === "16" || selectedFile === "17") {
      return;
    }
    const fileType = fileTypeMap[selectedFile];

    // Only fetch if compare mode is on, file type is valid, not T1, and we don't already have the image
    if (fileType && compareMode && fileType !== "T1" && GTimageUrls[fileType]) {
      // Image already exists, no need to fetch
      return;
    }
    
    if (fileType && compareMode && fileType !== "T1") {
      fetchGTImage(fileType, true);
    }
  }, [selectedFile, compareMode]);



  //controls the menu display based on which file type has been uploaded
  useEffect(() => {
    if (isCTUploaded){
      setFilteredMenuItems( generateItems("CT", showHiddenItems));
    }
    if (!isCTUploaded){
      setFilteredMenuItems(generateItems("MRI", showHiddenItems));
    }
    router.refresh()
    

  }, [isCTUploaded, showHiddenItems]);

  //----------------------
  //Many key functions are below
  //----------------------

  //Callback functions are below which get passed to child components
  //Callbacks get saved in memory and are not reacreated on every re-render
  const handleFileChangeAction = useCallback((value:string)=>{ //this is the chosen AI prediction type
    setSelectedFile(value)

  },[])

  const handleScanChangeAction = useCallback((value:boolean)=>{ //this is the scan type, CT or MRI
    setIsCTUploaded(value)

  },[])

  const handleFileListChange = useCallback((value:UploadFile[])=>{ //this is the uploaded NIFTI data file
    setUploadedFileList(value)
  },[])

  const handleGTFileListChange = useCallback((value:UploadFile[], fileType:string)=>{ //this is the uploaded NIFTI data file
    setGTUploadedFileList((prev) => ({ ...prev, [fileType]: value }))
  },[])



  const handleUploadStageAction = useCallback((value:number)=>{ 
    setUploadStage(value)
  },[])


  const uploadGTToBackend = async (options: any, fileType:string) => {
    const { file, onProgress, onSuccess, onError } = options;

    const formData = new FormData();
    formData.append('nifti', file);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/scanner/displayrooms/upload-GT?type=${fileType}`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Upload failed: ${errorText || res.statusText}`);
      }

      const result = await res.json();
      onSuccess(result, file);

    } catch (err) {
      console.error('Ground truth upload error:', err);
      onError(err);
    }
  };



  const handleGroundTruthUpload = (info: any, fileType:string) => {
    const { file, fileList } = info;
    
    console.log(`Ground truth upload onChange - Status: ${file.status}, FileType: ${fileType}`, fileList);
    
    // Update the file list with the current state from fileList
    setGTUploadedFileList(prev => {
      const updated = { ...prev, [fileType]: fileList };
      console.log('Updated GT file list:', updated);
      return updated;
    });

    const { status } = file;
    if (status === "done") {
      message.success(`${file.name} ground truth file uploaded successfully.`);
    } else if (status === "error") {
      message.error(`${file.name} ground truth file upload failed.`);
    } else if (status === "uploading") {
      console.log(`Uploading ${file.name}...`);
    }
    
  };


  const setHiddenItems = (showHidden:boolean) => {
    setShowHiddenItems(showHidden);
  };

  const handleCompare = () => {
    setCompareMode(!compareMode);
  };

  

  //Trigger the backend to conver the MRA into a 3D vtp volume which we will be able to render in the frontend:
  async function fetchConvertedMRAvtp() {
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/scanner/displayrooms/convertMRA', {credentials: 'include'});
      if (response.ok) {
        let result = null;
        const data = await response.json();
        const taskId = data.task_id;
        while (!result) {
          await new Promise((r) => setTimeout(r, 5000)); // wait 2s

          const statusRes = await fetch(`${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/process/result/${taskId}`, {credentials: 'include'});
          const statusData = await statusRes.json();

          if (statusData.status === "completed") {
            const data = statusData.result
            if (data.url != ""){
              setVasculatureURL((prev) => data.url);  //This doesnt really get used and can probably be removed
            }
            return (data)
          } else {
            console.log(`3D MRA prediction pending`)
          }
        }
      }else {
        console.error("Failed to fetch converted MRA in .vtp form");
      }
    } catch (error) {
      console.error("Error fetching 3D MRA", error);
    }
  }

  //handle the 3D MRA button which displays the 3D vasculature using geometry viewer
  async function handleVasculature() {
    setVascLoading(true)
      try {
          const fetchedData = await fetchConvertedMRAvtp();
          if (fetchedData.url != ""){
            //This route runs when the backend is using S3 file storage, and so returns a pre-signed URL to the image stored in S3
            const fileRes = await fetch(fetchedData.url);
            if (!fileRes.ok) {
              console.error("File download failed:", fileRes.statusText);
              return;
            }
            const buffer = await fileRes.arrayBuffer();
            const blob = new Blob([buffer], { type: fileRes.headers.get("Content-Type") || "application/octet-stream" });
            const blobUrl = URL.createObjectURL(blob);


            setVascLoading(false)

            // 4. Open your geometry viewer with the Blob URL wrapped in brackets
            const encoded = encodeURIComponent(`[${blobUrl}]`);
            window.open(`/NewGeometryViewer/index.html?fileURL=${encoded}`);

                    


          } else if (fetchedData.file_path != "") {
            //This route runs when the backend is using local file storage, and so returns a  path to the image stored in the backend disk


            const url = "/NewGeometryViewer/index.html?fileURL=%5B" + encodeURIComponent(domain + fetchedData.file_path) + "%5D";
            setVascLoading(false)
            window.open(url);

            
          } else{
            throw new Error("Fetched URL is undefined");

          }
          
      } catch (error) {
          console.error("Error fetching VTP URL:", error);
          setVascLoading(false)
      }
  }



  const fetchNiftiImage = async (fileType: string) => {
    if (imageUrls[fileType]) {
      setLoading((prev) => ({ ...prev, [fileType]: false }));
      return;
    }
    setLoading((prev) => ({ ...prev, [fileType]: true }));

    try {
      const response = await fetch(
        (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +`api/scanner/displayrooms/get-nifti?file_type=${fileType}`,
        {
          method: "GET",
          credentials: 'include',
        }
      );
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      if (!response.ok) {
        console.error(`HTTP error! status: ${response.status}`);
        return;
      }

      const contentType = response.headers.get('content-type');
      console.log('Content-Type:', contentType);
      
      if (contentType && contentType.includes('application/json')) {
        const errorData = await response.json();
        console.error("Server returned JSON error:", errorData);
        return;
      }

      const arrayBuffer = await response.arrayBuffer();
      console.log('ArrayBuffer size:', arrayBuffer.byteLength);
      
      if (arrayBuffer.byteLength === 0) {
        console.error('Received empty response');
        return;
      }
      
      const blob = new Blob([arrayBuffer], { type: contentType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      setImageUrls((prev) => ({ ...prev, [fileType]: url }));
      
    } catch (error) {
      console.error("Error fetching NIfTI image:", error);
    } finally {
      setLoading((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  //fetch a ground truth image
  const fetchGTImage = async (fileType: string, processed=true) => {
    setGTLoading((prev) => ({ ...prev, [fileType]: true }));

    const fetch_route = processed 
      ? `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/scanner/displayrooms/get-nifti?file_type=GT${fileType}Proc` 
      : `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/scanner/displayrooms/get-nifti?file_type=GT${fileType}`;

    try {
      const response = await fetch(fetch_route, {
        method: "GET",
        credentials: 'include',
      });
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('application/json')) {
          const errorData = await response.json();
          console.error("Server returned JSON error:", errorData);
          message.error("Failed to fetch Ground Truth image.");
          return;
        }

        const arrayBuffer = await response.arrayBuffer();
        
        if (arrayBuffer.byteLength === 0) {
          console.error('Received empty response for Ground Truth');
          message.error("Received empty Ground Truth file.");
          return;
        }
        
        const blob = new Blob([arrayBuffer], { type: contentType || 'application/octet-stream' });
        
        // Revoke old URL if it exists
        const oldUrl = GTimageUrls[fileType];
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }
        
        const url = URL.createObjectURL(blob);
        setGTImageUrls((prev) => {
          const updated = { ...prev, [fileType]: url };
          console.log(`Ground Truth image URL set for ${fileType}:`, url);
          console.log('Updated GTimageUrls state:', updated);
          return updated;
        });
      } else {
        const errorText = await response.text();
        console.error(`Failed to fetch Ground Truth NIfTI image (${response.status}):`, errorText);
        message.error(`Failed to fetch Ground Truth image (${response.status}).`);
      }
    } catch (error) {
      console.error("Error fetching Ground Truth NIfTI image:", error);
      message.error("Error fetching Ground Truth image.");
    } finally {
      setGTLoading((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  const handleGTProcess = async (fileType:string) => {
    const hideGTLoadingMessage = message.loading("Your Ground Truth is being processed. Please wait, this may take several minutes.", 0);

    setGTprocessing((prev) => ({ ...prev, [fileType]: true }));

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/scanner/displayrooms/process-nifti?prefix_to_process=GT${fileType}&output_file_type=GT${fileType}Proc`,
        {
          method: "GET",
          credentials: 'include',
        }
      );
      
      if (!response.ok) {
        hideGTLoadingMessage();
        const errorText = await response.text();
        console.error("Failed to start processing:", errorText);
        message.error("Failed to start Ground Truth processing.");
        return;
      }

      const data = await response.json();
      const taskId = data.task_id;
      console.log(`Ground Truth processing started with task ID: ${taskId}`);


      let result = null;
      let attempts = 0;
      const maxAttempts = 120; // 10 minutes max (120 * 5 seconds)

      while (!result && attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 5000)); // wait 5s
        attempts++;

        const statusRes = await fetch(
          `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/process/result/${taskId}`,
          { credentials: 'include' }
        );

        if (!statusRes.ok) {
          console.error(`Failed to check status (attempt ${attempts}):`, statusRes.status);
          continue;
        }

        const statusData = await statusRes.json();
        console.log(`GT processing status (attempt ${attempts}):`, statusData.status);

        if (statusData.status === "completed") {
          result = statusData.result;
          hideGTLoadingMessage();
          message.success("Ground Truth processed successfully.");
          
          console.log(`Processing completed for ${fileType}, fetching image...`);
          // Fetch the processed image
          await fetchGTImage(fileType, true);
          console.log(`Image fetch completed for ${fileType}`);
          break;

        } else if (statusData.status === "failed") {
          hideGTLoadingMessage();
          message.error("Ground Truth processing failed.");
          console.error("Processing failed:", statusData.error || statusData);
          break;
        }
      }

      if (attempts >= maxAttempts) {
        hideGTLoadingMessage();
        message.error("Ground Truth processing timed out.");
        console.error("Processing timed out after", attempts, "attempts");
      }

    } catch (error) {
      hideGTLoadingMessage();
      console.error("Error processing Ground Truth:", error);
      message.error("Error processing Ground Truth.");
    } finally {
      setGTprocessing((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  const handleDeleteGT = async (fileType:string) => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/delete-file?prefix=GT${fileType}`,
        {
          method: "DELETE",
          credentials: 'include',
        }
      );
      if (response.ok) {
        message.success("Ground Truth deleted successfully.");
        
        // Clean up the blob URL if it exists
        const oldUrl = GTimageUrls[fileType];
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }
        
        // Reset all GT-related state for this file type
        setGTImageUrls((prev) => ({ ...prev, [fileType]: null }));
        setGTUploadedFileList((prev) => ({ ...prev, [fileType]: [] }));
        setGTprocessing((prev) => ({ ...prev, [fileType]: false }));
        setGTLoading((prev) => ({ ...prev, [fileType]: false }));
        
        console.log(`Ground Truth state cleared for ${fileType}`);
      } else {
        const errorText = await response.text();
        console.error("Failed to delete Ground Truth:", errorText);
        message.error("Failed to delete Ground Truth.");
      }
    } catch (error) {
      console.error("Error deleting Ground Truth:", error);
      message.error("Error deleting Ground Truth.");
    }
  };


  const handleMenuClick = async (e: any) => {
    if (e.key === "logout") {
      await handleDeleteAllFiles(false)
      handleLogout()
    }
    if (e.key === "skip") {
      Modal.confirm({
        title: "Image Not Processed",
        content: "You haven't processed an input scan, are you sure you want to continue? To use the app with data, return to the Upload page, upload a .nii file and click the green arrow.",
        okText: "Yes, Skip",
        onOk() {
          setHiddenItems(true)
          setSelectedFile("10")
        },
        onCancel(){
          handleMenuClick({key: "upload"})
        },
      })
    }
    if (e.key === "delete") {
      await handleDeleteAllFiles(true)
    }
    setSelectedFile(e.key);
    setLoading({
      T1: true,
      MRA: true,
      T2: true,
      PD: true,
      SWI: true,
      MRASAG_RAW: true,
      MRASAG_MODIFIED: true,
      DWI: true,
      ADC: true,
      FLAIR: true
    });
  };

  const handleLogout = async () => {
    try {

      const res = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/')+'api/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error(`Logout failed (${res.status})`);
      }
      message.success('Logged out successfully.');

      router.push('/login');
    } catch (err) {
      console.error(err);
      message.error( 'Logout failed. Please try again.');
    }
  };


  const handlePredict = async (fileType: string) => {
    setPredictLoading((prev) => ({ ...prev, [fileType]: true }));
    try {
      const response = await fetch(
        (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +`api/predict/${fileType.toLowerCase()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: 'include',
        }
      );
      if (response.ok) {
        let result = null;
        const data = await response.json();
        const taskId = data.task_id;
        while (!result) {
          await new Promise((r) => setTimeout(r, 5000)); // wait 5s

          const statusRes = await fetch(`${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/process/result/${taskId}`, {credentials: 'include'});

          const statusData = await statusRes.json();

          if (statusData.status === "completed") {
            result = statusData.result;
            message.success(`${fileType} prediction complete. Fetching image`);
            // Clear the existing image URL to force refetch
            setImageUrls((prev) => ({ ...prev, [fileType]: null }));
            fetchNiftiImage(fileType);
          } else {
            console.log(`${fileType} prediction pending`)
          }
        }



        
      } else {
        message.error(`Failed to predict ${fileType}`);
      }
    } catch (error) {
      console.error(`Error predicting ${fileType}:`, error);
      message.error(`Error predicting ${fileType}`);
    } finally {
      setPredictLoading((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  const handleDeleteAllFiles = async (refresh = true) => {
    try {
      const response = await fetch(
        (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +`api/delete-temporary-files`,
        {
          method: "DELETE",
          credentials: 'include',
        }
      );
      if (response.ok) {
        message.success("All files deleted successfully.");
        setImageUrls({
          T1: null,
          MRA: null,
          T2: null,
          PD: null,
          SWI: null,
          MRASAG_RAW: null,
          MRASAG_MODIFIED: null,
          DWI: null,
          ADC: null,
          FLAIR: null
        });
        setUploadedFileList([]);
        setUploadStage(0);
        setIsCTUploaded(false); //Invariant: we want to always start an upload assuming MRI is going to be uploaded, as we only change isCTUploaded if a CT upload is triggered
        if (refresh) {
          window.location.reload(); //Added a page reload to clear existing DICOM viewers from cache and take the user back to upload page; though can be removed once a better way to clear viewers from memory is found.
        }
        } else {
        message.error("Failed to delete files.");
      }
    } catch (error) {
      console.error("Error deleting files:", error);
      message.error("Error deleting files.");
    }
  };

  //const generateUniqueId = (label: string) => `${label}-${Date.now()}`;
  const generateUniqueId = (label: string) => label; //new version of PapayaTest component handles unique Ids internally. This function is retained to allow future flexibility in case we want to edit naming conventions in future, but for now is the constant function.



  //---------------------
  //END of key function definitions
  //------------------------


  //Below is a memoized content value which is what appears in the central part of the screen, and re-renders based on the selected menu file
  const content = useMemo(() => {
    if (selectedFile === "upload") {
      return (
        //UserCards comes from UserNiftiInput file and is the uplaod creen
        <UserCards selectedFile = {selectedFile} handleFileChangeAction={handleFileChangeAction} isCTUploaded={isCTUploaded} handleScanChangeAction={handleScanChangeAction} handleDeleteAction = {handleDeleteAllFiles} fileList ={uploadedFileList} handleFileListAction = {handleFileListChange} current = {uploadStage} handleCurrentAction = {handleUploadStageAction} setFilteredMenuItemsAction={setHiddenItems}/>

      );
    }
    if (selectedFile === "17") {
      //show all page
      return (
        <div
          className="flex justify-center items-center h-auto bg-black pt-8"
          style={{ borderRadius: borderRadiusLG }}
        >
        <ShowAll />
        </div>
      );
    }
    if( selectedFile === "admin"){
      return(
        <Admin></Admin>
      )
    }
    if (selectedFile === "ShowThree") {
      return (
        <div
          className="flex justify-center items-center h-auto bg-black pt-8"
          style={{ borderRadius: borderRadiusLG }}
        >
          <ShowThree />
        </div>
      );
    }
    if (selectedFile == "22"){
      //MRA V3
      return(
        <UnderMaintance></UnderMaintance>
        //<MRAPage onDeleteAction = {handleDeleteAllFiles} onPredictAction={handlePredict} onVascAction={handleVasculature} predictLoading={predictLoading} imageUrls={imageUrls} vascLoading ={vascLoading} loading = {loading} GTimageUrls={GTimageUrls} GTFileList={GTFileList} GTloading={GTloading} GTprocessing = {GTprocessing} fileTypeMap={{"22": "MRA"}} selectedFile={selectedFile} handleDeleteGTAction={handleDeleteGT} generateUniqueIdAction={generateUniqueId} viewerHeight={"600px"} HalfViewerWidth={"90%"} handleGroundTruthUploadAction={handleGroundTruthUpload} handleGTProcessAction={handleGTProcess} uploadGTToBackendAction={uploadGTToBackend} showCompare={compareMode} handleCompareAction={handleCompare}/>
      )
    }
    if (selectedFile === "V2") {
      //MRA V2
      return (
        //<UnderMaintance></UnderMaintance>
        <div
          className="flex justify-center items-center h-auto bg-black pt-8"
          style={{ borderRadius: borderRadiusLG }}
        >
          <SliceSlider sliceLoading = {sliceLoading} setSliceLoading ={setSliceLoading} />
        </div>
      );
    }
    if (selectedFile === "V1") {
      //MRA V1
      return (
        <UnderMaintance></UnderMaintance>
        // <div className = "flex flex-col items-center justify-start max-w-6xl w-full mt-4  p-4">
        //   <div  className = "pb-6 w-full flex justify-center">
        //     <ToolBar onDelete = {handleDeleteAllFiles} onPredict = {handlePredict} fileType = {"V1"} handleVasculature = {handleVasculature} predictLoading = {predictLoading} type = {"V1"} onCompare ={handleCompare}/>

        //   </div>
        //   <div
        //     className="flex flex-col justify-center items-center h-256 pt-4 px-4 pb-4"
        //     style={{ borderRadius: borderRadiusLG }}
        //   >


        //     {/* Viewers */}
        //     <div className="flex flex-row justify-between w-full space-x-4">
        //       {/* V1 (MRASAG_RAW) Viewer */}
        //       <div style={{ flex: 1 }}>
        //         <h3 className="text-white mb-2 font-bold text-center">V1</h3>
        //         {loading["MRASAG_RAW"] ? (
        //           <div className="flex justify-center items-center h-full">
        //             <Spin size="large" />
        //           </div>
        //         ) : (
        //           <PapayaTest
        //             imageUrl={imageUrls["MRASAG_RAW"]}
        //             containerId={generateUniqueId("viewer-MRASAG_RAW")}
        //             height="500px"
        //             width="90%"
        //             singleViewOnly={true} // Disable orthogonal views
        //           />
        //         )}
        //       </div>

        //       {/* V1m (MRASAG_MODIFIED) Viewer */}
        //       <div style={{ flex: 1 }}>
        //         <h3 className="text-white mb-2 font-bold text-center">V1m</h3>
        //         {loading["MRASAG_MODIFIED"] ? (
        //           <div className="flex justify-center items-center h-full">
        //             <Spin size="large" />
        //           </div>
        //         ) : (
        //           <PapayaTest
        //             imageUrl={imageUrls["MRASAG_MODIFIED"]}
        //             containerId={generateUniqueId("viewer-MRASAG_MODIFIED")}
        //             height="500px"
        //             width="90%"
        //             singleViewOnly={true} // Disable orthogonal views
        //           />
        //         )}
        //       </div>
        //     </div>
        //   </div>
        // </div>
      );
    }

    const fileTypeMap: { [key: string]: string } = {
      "10": "T1",
      "22": "MRA",
      "12": "T2",
      "11": "PD",
      "13": "SWI",
      "15": "MRASAG",
      "19": "DWI",
      "20": "ADC",
      "21": "FLAIR",
      V1: "MRASAG_RAW",
      V1m: "MRASAG_MODIFIED",
    };

    const fileType = fileTypeMap[selectedFile];
    const titles: { [key: string]: string } = {
      T1: "T1",
      MRA: "MRA",
      T2: "T2",
      PD: "PD",
      SWI: "SWI",
      DWI: "DWI",
      ADC: "ADC",
      FLAIR: "FLAIR",
      MRASAG_RAW: "MRASAG_RAW (V1)",
      MRASAG_MODIFIED: "MRASAG_MODIFIED (V1m)",
    };

    const showPredictButton = true; // Always show the predict button now

    const isMrasagLarge = selectedFile === "V1" || selectedFile === "V1m";
    const viewerHeight = isMrasagLarge ? "625px" : "600px";
    const viewerWidth = isMrasagLarge ? "100%" : "100%";
    const HalfViewerWidth = isMrasagLarge ? "90%" : "90%";
    

    const showCompare = compareMode && fileType != "T1"

    //standard display for the remaining file types
    return (
        <div className="flex flex-col items-start max-w-6xl w-full mt-4  p-4">
          <div  className = "pb-6 w-full flex justify-center">
            <ToolBar onDelete = {handleDeleteAllFiles} onPredict = {handlePredict} fileType = {fileType} handleVasculature = {handleVasculature} predictLoading = {predictLoading} handleFileChangeAction ={handleFileChangeAction} type = {fileType} onCompare = {handleCompare}/>

          </div>
          <div className="w-full mt-8">
            <div className="flex flex-col flex-grow h-auto ">
              <div className={`flex ${showCompare ? 'flex-col lg:flex-row gap-4 lg:gap-8' : 'flex-col'}items-center justify-start`}>
            
                {/* Main Viewer Section */}
                <div className={`${showCompare? 'w-1/2' : 'w-full'} flex flex-col items-center`}>
                  <h3 className="text-white mb-4 font-bold">
                    {titles[fileType]}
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
                        width={showCompare ? HalfViewerWidth: viewerWidth}
                        //width = {viewerWidth}
                      />
                    ) : loading[fileType] ? (
                      <div className="flex justify-center items-center h-full">
                        <Spin size="large" />
                      </div>
                    ) : ( 
                      <div className="flex justify-center items-center text-center h-full text-white">
                        No prediction has been generated for {titles[fileType]}. <br/>
                        Press Predict on the toolbar above.
                      </div>
                    )}
                  </div>
                </div>

                {/* Ground Truth Section */}
                {showCompare && (<CompareUpload GTimageUrls={GTimageUrls} GTFileList={GTFileList} GTloading={GTloading} GTprocessing = {GTprocessing} fileTypeMap={fileTypeMap} selectedFile={selectedFile} handleDeleteGTAction={handleDeleteGT} generateUniqueIdAction={generateUniqueId} viewerHeight={viewerHeight} HalfViewerWidth={HalfViewerWidth} handleGroundTruthUploadAction={handleGroundTruthUpload} handleGTProcessAction={handleGTProcess} uploadGTToBackendAction={uploadGTToBackend}/>)}
              </div>
            </div>
          </div>
        </div>
    );
  }, [
    selectedFile,
    imageUrls,
    loading,
    predictLoading,
    isCTUploaded,
    compareMode,
    GTimageUrls,
    GTloading,
    GTprocessing,
    GTFileList
  ]);

  return (
    <AntdThemeProvider>
    <Layout style={{ minHeight: "100vh" }}>
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={(value) => setCollapsed(value)}
          style={{
            overflow: "auto",
            height: "100vh",
            position: "fixed",
            insetInlineStart: 0,
            top: 0,
            bottom: 0,
          }}
        >
          <div style= {{
            height: navHeight//NOTE: this needs to be fixed by chaning the Nav bar to be an antd header, so that the sider can sit directly beneath it
          }}></div> 
          <Menu
            theme="dark"
            defaultSelectedKeys={["upload"]}
            defaultOpenKeys = {["sub3"]}
            selectedKeys={[selectedFile]}
            mode="inline"
            items={filteredMenuItems}
            onClick={handleMenuClick}
          />
        </Sider>

      
      
      <Layout style={{ marginLeft: collapsed ? 80 : 200}}>
        <Content >
          <div className = "min-h-screen"
            style={{
              minHeight: "100%",
              //height: "100%",
              background: "var(--primary)",
              justifyContent: "center",
              alignContent: "center",
              padding: "20px",
            }}
          >
            
              <div className="max-w-7xl mx-auto">
                <div
                  className="min-h-[calc(100vh-96px)] mb-8 flex flex-col justify-start items-center h-full bg-black rounded-lg shadow-lg shadow-[#000000] overflow-auto"
                >
                  {content}
                </div>
              </div>
            
            
          </div>
        </Content>
      </Layout>
    </Layout>
    </AntdThemeProvider>
  );
};

export default App;

