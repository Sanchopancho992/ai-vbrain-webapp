"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import { api } from "@/lib/api";
import { useTokenRefresh } from "@/hooks/useTokenRefresh";

// App shell: persistent sidebar + main content.
// - backend confirms session  -> render normally
// - backend up, no session     -> redirect to /login
// - backend unreachable        -> render in DEMO mode (viewers use the bundled
//   brain) so the app is fully browsable offline.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ok" | "demo">("checking");
  useTokenRefresh();

  useEffect(() => {
    let alive = true;
    api.me().then((status) => {
      if (!alive) return;
      if (status === "authed") setState("ok");
      else if (status === "offline") setState("demo");
      else router.push("/login");
    });
    return () => {
      alive = false;
    };
  }, [router]);

  if (state === "checking") {
    return (
      <div className="flex h-screen items-center justify-center bg-ink-900 text-muted">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-ink-900">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {state === "demo" && (
          <div className="sticky top-0 z-10 border-b border-brand-lime/20 bg-brand-lime/10 px-6 py-2 text-center text-xs text-brand-lime">
            Demo mode - backend offline. Viewers show a bundled sample brain; upload
            and predictions are disabled until the backend is running.
          </div>
        )}
        <div className="p-6">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
