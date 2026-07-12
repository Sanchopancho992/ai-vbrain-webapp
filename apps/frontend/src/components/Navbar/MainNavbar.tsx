"use client"
import Link from "next/link";
import { UserOutlined , LogoutOutlined} from "@ant-design/icons";
import Image from 'next/image'
import {Button, message, Tooltip} from "antd"
import AntdThemeProvider from "@/app/AntdThemeProvider";
import { useRouter } from "next/navigation";




export default function MainNavbar() {
  const router = useRouter();

  
  const handleLogout = async () => {
    try {

        const res = await fetch(`${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/logout`, {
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



  return (
    <AntdThemeProvider>
    <header className="flex h-16 justify-between items-center sticky top-0 z-50 backdrop-blur-md bg-white/70 border-b border-white/20 shadow-lg">
    
      <Link href="/scanner" passHref>
        <div className="flex-grow mx-1 cursor-pointer transition duration-200 ease-in-out hover:opacity-75">
          <Image 
            src="/images/logo.png"
            width = {1274}
            height ={233}
            alt = "AI-vBrain logo"
            style ={{width: "200px" }} //may want to change this later, currently designed to match the width of the vertical NavBar
          />
        </div>
      </Link>
      {/* <div className = "flex items-right">
      <Tooltip placement="top" title="Logout" trigger="hover">
        <Button onClick={handleLogout} type="text" disabled={false}>
        <div className="flex items-center mx-4 text-primary text-lg ">
          <LogoutOutlined />
        </div>
      </Button>
      </Tooltip>
      
      <Button href="/profile"  type="text" disabled={true}>
        <div className="flex items-center mx-4 text-primary text-lg ">
          <UserOutlined />
        </div>
      </Button>
      </div> */}
    </header>
    </AntdThemeProvider>
  );
}
