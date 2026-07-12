import { ReactNode } from "react";
import MainNavbar from "@/components/Navbar/MainNavbar";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col h-screen bg-black">
      <MainNavbar />
      {children}
    </div>
  );
}
