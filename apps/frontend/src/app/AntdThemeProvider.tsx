"use client";
import { ConfigProvider } from "antd";
import React from "react";

export default function AntdThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        components: {
          Button: {
            primaryShadow: "0 2px 0 rgba(5,145,255,0.1)",
            dangerShadow: "0 2px 0 rgba(5,145,255,0.1)",
            fontWeight: "700"
          },
          Spin: {
            colorPrimary: "#dcff9d",

          },
          Switch:{
            colorPrimary: "#dcff9d",
          },
          Card: {
            lineWidth: 5,
          },
          Upload:{
            colorBorder: "#dcff9d",
            actionsColor: "#dcff9d",
          },
          Tooltip:{
            colorTextLightSolid: "#000000",
          }
        },
        token: {
          colorPrimary: "#3c436b",
          colorInfo: "#dcff9d",
          colorBgBase: "#000000",
          colorTextBase: "#ffffff",
          colorSuccess: "#dcff9d",
          colorWarning: "#fab514",
          colorBorderSecondary: "#242840",
          colorBgContainer: "#000000",
          colorBgElevated: "#242840",
          borderRadiusLG: 20,
          colorBorder: "#3c436b",
          colorBgSpotlight: "#dcff9d",
          
          
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}