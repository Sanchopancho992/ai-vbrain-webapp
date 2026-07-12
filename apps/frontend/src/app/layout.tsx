import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { ViewTransitions } from "next-view-transitions";
import AntdThemeProvider from "./AntdThemeProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "AI-vBrain",
  description:
    "AI-powered MRI analysis - synthesize modalities and vasculature from a single scan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ViewTransitions>
      <html lang="en" className={`${inter.variable} dark`}>
        <body className={`${inter.className} bg-ink-900 text-[#e8eaf0] antialiased`}>
          <AntdRegistry>
            <AntdThemeProvider>{children}</AntdThemeProvider>
          </AntdRegistry>
        </body>
      </html>
    </ViewTransitions>
  );
}
