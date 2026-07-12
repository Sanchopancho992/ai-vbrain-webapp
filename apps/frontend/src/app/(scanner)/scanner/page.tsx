import { redirect } from "next/navigation";

// Old entry point - the app now lives under /app/*.
export default function ScannerPage() {
  redirect("/app/upload");
}
