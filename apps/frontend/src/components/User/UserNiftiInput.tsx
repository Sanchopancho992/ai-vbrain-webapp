"use client";
import {
  Card,
  Form,
  Input,
  DatePicker,
  Upload,
  UploadProps,
  message,
  Button,
  Switch,
  Steps,
  Popconfirm,
  theme,
  notification,
} from "antd";
import {
  InboxOutlined,
  FolderAddOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { CSSProperties } from "react";
import AntdThemeProvider from "@/app/AntdThemeProvider";
import type { UploadFile } from "antd";

//-----------------
//Main upload file page
//--------------

type BreadcrumbItem = {
  href: string;
  title: JSX.Element | string;
};

import type { ReactNode } from "react";

export interface FileItem {
  key: string;
  label: string;
  children?: FileItem[];
}

export interface MenuItem {
  key: string;
  icon?: ReactNode;
  label: ReactNode;
  children?: FileItem[];
  disabled?: boolean;
}

interface UserNiftiInputProps {
  selectedFile: string;
  handleFileChangeAction: (value: string) => void;
  isCTUploaded: boolean;
  handleScanChangeAction: (value: boolean) => void;
  handleDeleteAction: () => void;
  fileList: UploadFile[];
  handleFileListAction: (value: UploadFile[]) => void;
  current: number;
  handleCurrentAction: (value: number) => void;
  setFilteredMenuItemsAction: (showHidden: boolean) => void;
}

const domain = process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/';


const { Dragger } = Upload;

const customUpload = async (options: any) => {
  const { file, onProgress, onSuccess, onError } = options;
  
  const formData = new FormData();
  formData.append('nifti', file);
  
  try {
    const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/scanner/displayrooms/upload-nifti', {
      method: 'POST',
      body: formData,
      credentials: 'include'
    });
    
    if (response.ok) {
      onSuccess(response, file);
    } else {
      onError(new Error('Upload failed'));
    }
  } catch (error) {
    onError(error);
  }
};

// Removed static mriUploadProps - will be created dynamically in component

//ARCHIVE:
//This next constant is not actively used in the current app as CT backend hasn't been implemented on the deployed version
//But it is kept here for future reference
const ctUploadProps: UploadProps = {
  action:
    process.env.NEXT_PUBLIC_DOMAIN_CT + `api/scanner/displayrooms/upload-nifti`, // CT upload to port 8001
  method: "POST",
  name: "nifti",
  multiple: false,
  withCredentials: true,
  onChange(info) {
    const { status } = info.file;
    if (status === "done") {
      message.success(`${info.file.name} file uploaded successfully.`);
    } else if (status === "error") {
      message.error(`${info.file.name} file upload failed.`);
    }
  },
  style: { color: "white" },
};

export default function UserCards({
  selectedFile,
  handleFileChangeAction,
  isCTUploaded,
  handleScanChangeAction,
  handleDeleteAction,
  fileList,
  handleFileListAction,
  current,
  handleCurrentAction,
  setFilteredMenuItemsAction,
}: UserNiftiInputProps) {
  //inherits props from UserDisplay currently) { //inherits props from UserDisplay currently
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [patientData, setPatientData] = useState<{patientName?: string, scanDate?: string}>({});
  const [localCurrent, setLocalCurrent] = useState(current);

  // Sync local state with prop changes
  useEffect(() => {
    setLocalCurrent(current);
  }, [current]);

  const { token } = theme.useToken();
  const router = useRouter();

  const steps = [
    {
      title: "Select scan and file type",
    },
    {
      title: "Upload file",
    },
  ];

  const next = () => {
    if (current === 0) {
      // Step 1: Just advance to upload step
      setLocalCurrent(1);
      handleCurrentAction(1);
    }
  };



  const prev = () => {
    handleCurrentAction(current - 1);
    handleDeleteAction();
  };

  const items = steps.map((item) => ({ key: item.title, title: item.title }));

  // Create dynamic upload props with patient data
  const getMriUploadProps = (): UploadProps => {
    const queryParams = new URLSearchParams();
    if (patientData.patientName) {
      queryParams.append('patient_name', patientData.patientName);
    }
    if (patientData.scanDate) {
      queryParams.append('scan_date', patientData.scanDate);
    }
    
    return {
      action: (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + `api/scanner/displayrooms/upload-nifti?${queryParams.toString()}`,
      method: "POST",
      name: "nifti",
      multiple: false,
      maxCount: 1,
      withCredentials: true,
      onChange(info) {
        const { status } = info.file;
        if (status === "done") {
          message.success(`${info.file.name} file uploaded successfully.`);
        } else if (status === "error") {
          message.error(`${info.file.name} file upload failed.`);
        }
      },
      style: { color: "white" },
    };
  };

  const handleSubmit = async () => {
    try {
      // No validation required - patient data is optional
      const hideLoading = message.loading(
        "Your scans are being processed. Please wait, this may take several minutes.",
        0
      );

      // Simulate loading state
      setLoading(true);

      try {
        // Build query parameters with patient data
        const queryParams = new URLSearchParams();
        if (patientData.patientName) {
          queryParams.append('patient_name', patientData.patientName);
        }
        if (patientData.scanDate) {
          queryParams.append('scan_date', patientData.scanDate);
        }
        
        const response = await fetch(
          (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') +
            `api/scanner/displayrooms/process-nifti?${queryParams.toString()}`,
          {
            method: "GET",
            credentials: "include",
          }
        );
        if (response.ok) {
          // Navigate based on whether CT is uploaded

          let result = null;
          const data = await response.json();
          const taskId = data.task_id;
          while (!result) {
            await new Promise((r) => setTimeout(r, 5000)); // wait 5s
            const statusRes = await fetch(
              (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + `api/process/result/${taskId}`,
              {
                credentials: 'include',
              }

            );
            const statusData = await statusRes.json();

            if (statusData.status === "completed") {
              result = statusData.result;
              setLoading(false);
              hideLoading();
              message.success("Images successfully processed.");
              if (isCTUploaded) {
                handleFileChangeAction("CT"); //Placeholder for now, preparing for when we put CT version and MRI version into the same display
                router.refresh();
              } else {
                setFilteredMenuItemsAction(true);

                handleFileChangeAction("10"); //T1
                const key = "alert-deletion";

                notification.open({
                  type: "warning",
                  message:
                    "Please make sure you either log-out or press one of the Delete buttons when you are finished.",
                  description:
                    "This will clear uploaded and generated files from our system.",
                  duration: 0, // stays until manually closed
                  key,
                  onClose: () => {},
                });

                router.refresh();
              }
            } else {
              console.log(`Image processing pending`);
            }
          }
        } else {
          setLoading(false);
          hideLoading();
          message.error("Failed to process scan.");
        }
      } catch (error) {
        setLoading(false);
        hideLoading();
        console.error("Error processing scan:", error);
        message.error("Error processing scan.");
      }
    } catch (error) {
      setLoading(false);
      message.error("Error processing scan.");
    }
  };

  // CSS for the loading dots (Blue color)
  const loadingDots: CSSProperties = {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  };

  const dot: CSSProperties = {
    width: "8px",
    height: "8px",
    background: "var(--accent)", // Blue color
    borderRadius: "50%",
    margin: "0 5px",
    animation: "bounce 1.2s infinite ease-in-out",
  };

  const contentStyle: CSSProperties = {
    color: token.colorTextTertiary,
    backgroundColor: token.colorFillAlter,
    borderRadius: token.borderRadiusLG,
    border: `1px solid ${token.colorBorder}`,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    height: "200px",
    display: "flex",
  };

  return (
    <AntdThemeProvider>
      <>
        <div
          className={`flex flex-col justify-center items-center h-[calc(100vh-96px)] w-full bg-black rounded-lg${
            loading ? "opacity-50" : ""
          }`}
        >
          <Card className="max-w-3xl w-full sm:w-4/5 md:w-4/5 lg:-2/3 my-12 rounded-lg text-center">
            <div className="text-2xl">
              Welcome to NeuroSync
            </div>
          </Card>
          <Card
            className="flex flex-col justify-between max-w-3xl w-full sm:w-4/5 md:w-4/5 lg:-2/3 my-12 rounded-lg"
            style={{ marginTop: "20px" }}
          >
            <Steps
              current={localCurrent}
              items={items}
              className="flex flex-col justify-center-safe md:flex-row"
              key={localCurrent}
            />
            <div style={contentStyle} key={`step-${localCurrent}`}>
              {localCurrent === 0 && (
                <div className="flex flex-col justify-center items-center w-full h-full px-8">
                  <p className="text-yellow-500 text-xl mb-6">Currently Under Trial</p>
                  
                  <Form form={form} className="w-full max-w-2xl" layout="vertical">
                    <div className="flex gap-4">
                      <Form.Item
                        name="patientName"
                        label={<span className="text-white">Patient Name (Optional)</span>}
                        className="flex-1"
                      >
                        <Input 
                          placeholder="Enter patient name" 
                          size="large"
                          onChange={(e) => setPatientData(prev => ({...prev, patientName: e.target.value}))}
                        />
                      </Form.Item>
                      
                      <Form.Item
                        name="scanDate"
                        label={<span className="text-white">Scan Date (Optional)</span>}
                        className="flex-1"
                      >
                        <DatePicker 
                          placeholder="Select scan date"
                          size="large"
                          className="w-full"
                          format="YYYY-MM-DD"
                          onChange={(date, dateString) => setPatientData(prev => ({...prev, scanDate: Array.isArray(dateString) ? dateString[0] : dateString}))}
                        />
                      </Form.Item>
                    </div>
                    

                  </Form>
                </div>
              )}
              {localCurrent === 1 && (
                <Form form={form} className="w-2/3 h-1/2 md:w-1/3">
                  <div className="items-center w-full h-full">
                    {/* MRI Upload Section */}
                    {!isCTUploaded && (
                      <Dragger
                        {...getMriUploadProps()}
                        className="my-2 cursor-pointer"
                        onRemove={handleDeleteAction}
                        defaultFileList={fileList}
                        onChange={(info) => {
                          const { status } = info.file;
                          if (status === "done") {
                            message.success(
                              `${info.file.name} file uploaded successfully.`
                            );
                            handleScanChangeAction(false); //validation
                            handleFileListAction(info.fileList);
                            // Automatically trigger processing after successful upload
                            handleSubmit();
                          } else if (status === "error") {
                            message.error(
                              `${info.file.name} file upload failed.`
                            );
                            handleScanChangeAction(false);
                            handleFileListAction([]);
                          }
                        }}
                      >
                        <div className="flex flex-col justify-center content-center">
                          <p className="ant-upload-drag-icon">
                            <FolderAddOutlined
                              style={{ color: token.colorSuccess }}
                            />
                          </p>
                        </div>
                      </Dragger>
                    )}
                    {/* CT Upload Section -- not relevant in the current app but kept here for future reference*/}
                    {isCTUploaded && (
                      <Dragger
                        {...ctUploadProps}
                        className="my-2 cursor-pointer"
                        onRemove={() => {
                          handleDeleteAction;
                        }}
                        defaultFileList={fileList}
                        accept=".nii, .nii.gz"
                        onChange={(info) => {
                          const { status } = info.file;
                          if (status === "done") {
                            message.success(
                              `${info.file.name} file uploaded successfully.`
                            );
                            handleScanChangeAction(true); //validation
                            handleFileListAction(info.fileList);
                            // Automatically trigger processing after successful upload
                            handleSubmit();
                          } else if (status === "error") {
                            message.error(
                              `${info.file.name} file upload failed.`
                            );
                            handleScanChangeAction(false);
                            handleFileListAction([]);
                          }
                        }}
                      >
                        <div className="flex flex-row justify-center items-center">
                          <p className="ant-upload-drag-icon">
                            <FolderAddOutlined
                              className="mr-3"
                              style={{ color: token.colorSuccess }}
                            />
                          </p>
                        </div>
                      </Dragger>
                    )}
                  </div>
                </Form>
              )}
            </div>
            <div style={{ marginTop: 24 }}>
              <div className={`flex ${localCurrent === 0 ? "justify-end" : "justify-between"} `}>
                {localCurrent > 0 && (
                  <Popconfirm
                    title="Going back will delete currently uploaded files"
                    description="Are you sure you want to go back?"
                    onConfirm={() => prev()}
                    onCancel={() => {}}
                    okText="Yes"
                    cancelText="No"
                  >
                    <Button style={{ margin: "0 8px" }}>
                      <ArrowLeftOutlined />
                    </Button>
                  </Popconfirm>
                )}
                {localCurrent < steps.length - 1 && (
                  <div className="flex gap-2">
                    <Button
                      type="primary"
                      onClick={next}
                      style={{ backgroundColor: "var(--accent)", color: "black" }}
                    >
                      <ArrowRightOutlined />
                    </Button>
                  </div>
                )}
                {localCurrent === steps.length - 1 && (
                  <div>
                    <Button
                      type="primary"
                      onClick={handleSubmit}
                      style={{ backgroundColor: "var(--accent)", color: "black" }}
                    >
                      Click the arrow <ArrowRightOutlined />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {loading && (
            <div className="fixed inset-0 flex flex-col items-center justify-center bg-black bg-opacity-50">
              <div className="loading-dots" style={loadingDots}>
                <div
                  className="dot bounce-animation"
                  style={{ ...dot, animationDelay: "0s" }}
                />
                <div
                  className="dot bounce-animation"
                  style={{ ...dot, animationDelay: "0.2s" }}
                />
                <div
                  className="dot bounce-animation"
                  style={{ ...dot, animationDelay: "0.4s" }}
                />
              </div>
              <div className="mt-4">
                <div style={{ opacity: 1 }}></div>
              </div>
            </div>
          )}
        </div>

        {/* CSS for the bounce animation */}
        <style jsx>{`
          @keyframes bounce {
            0%,
            100% {
              transform: scale(1);
            }
            50% {
              transform: scale(1.5);
            }
          }
        `}</style>
      </>
    </AntdThemeProvider>
  );
}
