import { redirect } from "next/navigation";

// The MRI app has no marketing landing page - go straight into the app.
// AppShell's auth guard redirects to /login if the user isn't signed in.
export default function Page() {
  redirect("/app/upload");
}
