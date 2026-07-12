"use client";
import { ConfigProvider, theme as antdTheme } from "antd";
import React from "react";

// Global AntD theme for the AI-vBrain design system: near-black surfaces,
// slate panels, lime accent. Hoisted once at the root layout.
export default function AntdThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        algorithm: antdTheme.darkAlgorithm,
        components: {
          Button: { fontWeight: "600" },
          Spin: { colorPrimary: "#dcff9d" },
          Switch: { colorPrimary: "#dcff9d" },
          Upload: { colorBorder: "#39414f" },
          Tooltip: { colorTextLightSolid: "#0b0d11" },
          Table: {
            headerBg: "#232a38",
            headerColor: "#c7cbe0",
            rowHoverBg: "#2a3140",
            colorBgContainer: "#1a1f29",
            borderColor: "#39414f",
          },
          Menu: {
            darkItemBg: "transparent",
            darkSubMenuItemBg: "transparent",
            darkItemSelectedBg: "#2a3140",
            darkItemSelectedColor: "#dcff9d",
            darkItemColor: "#c7cbe0",
          },
          Input: { colorBgContainer: "#171b24", colorBorder: "#39414f" },
          Select: { colorBgContainer: "#171b24", colorBorder: "#39414f" },
          DatePicker: { colorBgContainer: "#171b24", colorBorder: "#39414f" },
          Modal: { contentBg: "#1a1f29", headerBg: "#1a1f29" },
        },
        token: {
          colorPrimary: "#dcff9d",
          colorInfo: "#dcff9d",
          colorSuccess: "#dcff9d",
          colorWarning: "#fab514",
          colorError: "#ff6b6b",
          colorBgBase: "#0b0d11",
          colorTextBase: "#e8eaf0",
          colorBgContainer: "#1a1f29",
          colorBgElevated: "#232a38",
          colorBorder: "#39414f",
          colorBorderSecondary: "#2a3140",
          colorBgSpotlight: "#dcff9d",
          borderRadius: 10,
          borderRadiusLG: 16,
          fontFamily: "var(--font-sans), Inter, system-ui, sans-serif",
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
