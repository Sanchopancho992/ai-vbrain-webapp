"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { message } from "antd";
import { LimeButton } from "@/components/UI/Card";
import { api } from "@/lib/api";

// Redesigned dark login / register, reusing the central api client.
export default function LoginView() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") await api.login(email, password);
      else {
        await api.register(email, password);
        await api.login(email, password);
      }
      router.push("/app/upload");
    } catch (err: any) {
      message.error(
        `${mode === "login" ? "Login" : "Registration"} failed: ${err?.message || err}. Is the backend running?`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-900 px-4">
      {/* ambient glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand-lime/10 blur-[120px]" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">AI_vBrain</h1>
          <p className="mt-2 text-sm text-muted">
            AI-powered MRI analysis - modalities &amp; vasculature from a single scan.
          </p>
        </div>

        <div className="rounded-2xl border border-panel-border/50 bg-panel-card p-7">
          {/* tab toggle */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-ink-800 p-1">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-md py-2 text-sm font-semibold capitalize transition-colors ${
                  mode === m ? "bg-panel-hi text-brand-lime" : "text-muted hover:text-white"
                }`}
              >
                {m === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-white">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-panel-border bg-ink-700 px-4 py-3 text-white placeholder-muted outline-none focus:border-brand-lime/60"
                placeholder="you@hospital.org"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-white">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-panel-border bg-ink-700 px-4 py-3 text-white placeholder-muted outline-none focus:border-brand-lime/60"
                placeholder="••••••••"
              />
            </div>
            <LimeButton type="submit" loading={busy} className="mt-2 w-full">
              {mode === "login" ? "Sign in" : "Create account"}
            </LimeButton>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Research/demonstration use only - not for clinical diagnosis.
        </p>
      </div>
    </div>
  );
}
