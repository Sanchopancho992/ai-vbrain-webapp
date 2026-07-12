
import { ReactNode, useState } from "react";
import AntdThemeProvider from "@/app/AntdThemeProvider";
import {BulbOutlined, DeleteOutlined ,SplitCellsOutlined,RotateLeftOutlined,SwapOutlined ,CopyOutlined, EditOutlined, EyeOutlined, BgColorsOutlined, SaveOutlined, CodeSandboxOutlined, ArrowRightOutlined} from "@ant-design/icons"
import {Tooltip, Button, Typography, Card} from "antd"

//--------------------
//Component for the toolbar which appears at the top of the scan pages
//----------------------------------------

interface ToolButton {
  id: string;
  icon: React.ComponentType;
  label: string;
  description: string;
  disabled: boolean;
}

interface toolBarProps {
    onDelete: () => void;
    onPredict: (fileType:string) => void;
    fileType:string;
    handleVasculature: () => void;
    predictLoading: {[key: string]: boolean;};
    onCompare?: () => void;
    handleFileChangeAction?: (file:string) =>void;
    type?: string,
    onRotateAction?: () => void;
    vascLoading?: boolean;

}

const { Title, Text } = Typography;

//Tool buttons for the MRA V3 page
const toolButtonsMRAV3: ToolButton[] =[
    {
        id: 'predict',
        icon: BulbOutlined,
        label: "Predict",
        description: "Generate AI synthesized image",
        disabled: false,
    },
    {
        id: 'swap',
        icon: SwapOutlined,
        label: 'Swap views',
        description: 'Change the main view shown',
        disabled: false,
    },
    {
        id: 'delete',
        icon: DeleteOutlined,
        label: "Delete",
        description: "Delete ALL files",
        disabled: false,
    },
    {
        id: 'mra',
        icon: CodeSandboxOutlined,
        label: '3D',
        description: 'Show 3D MRA Vasculature',
        disabled: false,
    },
    {
        id: 'compare',
        icon: SplitCellsOutlined,
        label: 'Compare',
        description: 'Compare to ground truth',
        // description: 'Coming soon!',
        disabled: false,
    },
    {
        id: 'colors',
        icon: BgColorsOutlined,
        label: 'Colors',
        // description: 'Manage layer structure',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'show',
        icon: EyeOutlined,
        label: 'Show',
        // description: 'Toggle visibility settings',
        description: 'Coming soon!',
        disabled: true,
    },

    {
        id: 'save',
        icon: SaveOutlined,
        label: 'Save',
        // description: 'Save scan',
        description: 'Coming soon!',
        disabled: true,
    }
]

//Tool buttons for standard prediction pages
const toolButtons: ToolButton[] =[
    {
        id: 'predict',
        icon: BulbOutlined,
        label: "Predict",
        description: "Generate AI synthesized image",
        disabled: false,
    },
    {
        id: 'swap',
        icon: SwapOutlined,
        label: 'Swap views',
        description: 'Change the main view shown',
        disabled: false,
    },
    {
        id: 'delete',
        icon: DeleteOutlined,
        label: "Delete",
        description: "Delete ALL files",
        disabled: false,
    },
    {
        id: 'compare',
        icon: SplitCellsOutlined,
        label: 'Compare',
        description: 'Compare to ground truth',
        // description: 'Coming soon!',
        disabled: false,
    },
    {
        id: 'draw',
        icon: EditOutlined,
        label: 'Draw',
        // description: 'Draw on images',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'colors',
        icon: BgColorsOutlined,
        label: 'Colors',
        // description: 'Manage layer structure',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'show',
        icon: EyeOutlined,
        label: 'Show',
        // description: 'Toggle visibility settings',
        description: 'Coming soon!',
        disabled: true,
    },

    {
        id: 'save',
        icon: SaveOutlined,
        label: 'Save',
        // description: 'Save scan',
        description: 'Coming soon!',
        disabled: true,
    }
]


//Tool buttons for T1 page
const toolButtonsT1: ToolButton[] =[
    {
        id: 'go',
        icon: ArrowRightOutlined,
        label: "Go",
        description: "Make your first AI prediction",
        disabled: false,
    },
    {
        id: 'swap',
        icon: SwapOutlined,
        label: 'Swap views',
        description: 'Change the main view shown',
        disabled: false,
    },
    {
        id: 'delete',
        icon: DeleteOutlined,
        label: "Delete",
        description: "Delete ALL files",
        disabled: false,
    },
    {
        id: 'compare',
        icon: SplitCellsOutlined,
        label: 'Compare',
        description: 'Compare to ground truth',
        // description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'draw',
        icon: EditOutlined,
        label: 'Draw',
        // description: 'Draw on images',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'colors',
        icon: BgColorsOutlined,
        label: 'Colors',
        // description: 'Manage layer structure',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'show',
        icon: EyeOutlined,
        label: 'Show',
        // description: 'Toggle visibility settings',
        description: 'Coming soon!',
        disabled: true,
    },

    {
        id: 'save',
        icon: SaveOutlined,
        label: 'Save',
        // description: 'Save scan',
        description: 'Coming soon!',
        disabled: true,
    }
]

//Tool buttons for MRA V1 page
const V1ToolButtons: ToolButton[] =[
    {
        id: 'predictV1',
        icon: BulbOutlined,
        label: "Predict V1",
        description: "Generate VI (MRASAG_RAW)",
        disabled: false,
    },
    {
        id: 'predictV1m',
        icon: BulbOutlined,
        label: "Predict V1m",
        description: "Generate VIm (MRASAG_MODIFIED)",
        disabled: false,
    },
    {
        id: 'delete',
        icon: DeleteOutlined,
        label: "Delete",
        description: "Delete ALL files",
        disabled: false,
    },
    {
        id: 'swap',
        icon: SwapOutlined,
        label: 'Swap views',
        description: 'Change the main view shown',
        disabled: true,
    },
    {
        id: 'draw',
        icon: EditOutlined,
        label: 'Draw',
        // description: 'Draw on images',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'colors',
        icon: BgColorsOutlined,
        label: 'Colors',
        // description: 'Manage layer structure',
        description: 'Coming soon!',
        disabled: true,
    },
    {
        id: 'show',
        icon: EyeOutlined,
        label: 'Show',
        // description: 'Toggle visibility settings',
        description: 'Coming soon!',
        disabled: true,
    },

    {
        id: 'save',
        icon: SaveOutlined,
        label: 'Save',
        // description: 'Save scan',
        description: 'Coming soon!',
        disabled: true,
    }
  ]


export default function ToolBar({onDelete, onPredict, fileType, handleVasculature,  predictLoading, onCompare=()=>{}, handleFileChangeAction =()=>{}, type = "default", onRotateAction = ()=>{/* no-op: Cornerstone MPR already shows all three planes, so the old Papaya "swap views" rotation is unnecessary */}, vascLoading = false}:toolBarProps) {
    const [activeButton, setActiveButton] = useState<string>('edit');

    const handleButtonClick = (buttonId: string) => {
        setActiveButton(buttonId);
        console.log(`Tool selected: ${buttonId}`);
        if (buttonId=="delete"){
            onDelete();
        };
        if (buttonId =="predict"){
            onPredict(fileType);
        };
        if (buttonId =="predictV1"){
            onPredict("MRASAG_RAW");
        };
        if (buttonId =="predictV1m"){
            onPredict("MRASAG_MODIFIED");
        };
        if (buttonId == "mra"){
            handleVasculature();
        }
        if (buttonId == "swap"){
          console.log("swap")
          onRotateAction();
        }
        if (buttonId == "go"){
          console.log("go")
          handleFileChangeAction("12");
        }
        if (buttonId == "compare"){
          console.log("compare")
          onCompare();
        }
    };

    const items = type == "V1" ? V1ToolButtons : type == "MRA" ? toolButtonsMRAV3 : type =="T1"  ? toolButtonsT1 : toolButtons
    


  return (

    <>
    <AntdThemeProvider>
    <Card className="shadow-lg w-fit mx-auto">
      
      {/* Updated Responsive Grid Layout: 2x4 on small, 4x2 on medium, 8x1 on large */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 md:pb-3 lg:grid-cols-8 gap-2">
        {items.map((button) => {
          const IconComponent = button.icon;
          const isActive = activeButton === button.id;
          const refinedFileType = (button.id == "predictV1") ? "MRASAG_RAW" : (button.id == "predictV1m") ? "MRASAG_MODIFIED" : fileType;
          
          return (
            <Tooltip key={button.id} title={button.description} placement="bottom">
              <Button
                //type={isActive ? 'default' : 'primary'}
                type= "primary"
                onClick={() => handleButtonClick(button.id)}
                /*className={`
                  relative flex flex-col items-center justify-center h-20 w-full
                  transition-all duration-200 ease-in-out
                  hover:scale-105 hover:shadow-md
                  ${isActive ? 'shadow-md' : 'hover:bg-gray-50'}
                  
                `}*/

                className={`
                  relative flex flex-col items-center justify-center h-20 w-full
                  transition-all duration-200 ease-in-out
                  hover:scale-105 hover:shadow-md hover:bg-gray-100`}
                style={{
                  height: '80px',
                  minWidth: "70px",
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: "4px",
                  whiteSpace: "nowrap",

                }}
                disabled = {button.disabled}
                
                loading= {
                  button.id === "predict" || 
                  button.id === "predictV1" || 
                  button.id === "predictV1m"
                    ? predictLoading[refinedFileType]
                    : button.id === "mra"
                      ? vascLoading
                      : false
                }
              >
                <div style={{ 
                  fontSize: '20px', 
                  marginBottom: '2px',
                  //color: isActive ? 'var(--primary)' : 'white',
                  color: 'white',
                  lineHeight: "1px"
                }}>
                  <IconComponent />
                </div>
                <Text 
                  className={`text-xs font-medium text-white`}
                  style={{ fontSize: '12px', color: "white"}}
                >
                  {button.label}
                </Text>
                
              </Button>
            </Tooltip>
          );
        })}
      </div>
      
    </Card>
    </AntdThemeProvider>
    </>

  );
}
