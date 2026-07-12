'use client'
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import AntdThemeProvider from "./AntdThemeProvider";
import {Button} from "antd";

//Landing page
//This can be updated in future to contain information about ai-vbrain and act as the opening website



export default function Page() {
  const [data, setData] = useState(null);



  return (
    <AntdThemeProvider>
    <>
      <div className="min-h-screen bg-blue text-gray-900 flex flex-col">
        <nav className="w-full bg-white shadow-lg py-2 px-4 lg:px-6 z-10 flex justify-between items-center">
          <div className="flex items-center">
            <h1 className="text-xl lg:text-2xl font-bold mx-4 lg:mx-0">
              AI-vBrain
            </h1>
          </div>
          <div></div>
          <div>
            <Button type ="primary" href="/login" >
              Go to Scanner
            </Button>
          </div>
        </nav>
        <div className="px-4 py-6 lg:px-6">
          {data ? (
            <pre>{JSON.stringify(data, null, 2)}</pre>
          ) : (
            <p>Main page</p>
          )}
        </div>
      </div>
    </>
    </AntdThemeProvider>
  );
}
