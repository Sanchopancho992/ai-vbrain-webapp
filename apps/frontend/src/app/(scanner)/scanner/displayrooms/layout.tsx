import { ReactNode } from "react";
export default function DisplayLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col h-screen">{children}</div>;
}
