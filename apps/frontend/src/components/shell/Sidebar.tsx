"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "../UI/Icon";
import { api } from "@/lib/api";

// Left navigation matching the AI_vBrain design: wordmark, primary nav with
// custom icons + lime active state, expandable Results, and pinned bottom items.

interface NavItem {
  key: string;
  label: string;
  icon: string; // base icon name (stateful _click/_unclick)
  href?: string;
  children?: { key: string; label: string; href: string }[];
}

const PRIMARY: NavItem[] = [
  { key: "upload", label: "Upload", icon: "upload", href: "/app/upload" },
  {
    key: "results",
    label: "Results",
    icon: "results",
    children: [
      { key: "all", label: "All", href: "/app/results" },
      { key: "t1", label: "T1", href: "/app/results/T1" },
      { key: "mra", label: "MRA", href: "/app/results/MRA" },
      { key: "vasc", label: "3D vasculature", href: "/app/results/vasculature" },
    ],
  },
  { key: "report", label: "Report", icon: "report", href: "/app/report" },
  { key: "workspace", label: "Workspace", icon: "workspace", href: "/app/workspace" },
];

const BOTTOM: NavItem[] = [
  { key: "settings", label: "Settings", icon: "settings", href: "/app/settings" },
  { key: "help", label: "Help", icon: "help", href: "/app/help" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [resultsOpen, setResultsOpen] = useState(
    pathname.startsWith("/app/results")
  );

  const isActive = (href?: string) =>
    href && (pathname === href || (href !== "/app/results" && pathname.startsWith(href)));

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    router.push("/login");
  };

  const rowClass = (active: boolean) =>
    `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
      active
        ? "bg-panel-card text-brand-lime font-semibold"
        : "text-muted-strong hover:bg-panel-card/60 hover:text-white"
    }`;

  return (
    <aside className="flex h-screen w-[248px] shrink-0 flex-col bg-panel px-4 pb-5 pt-6">
      {/* Wordmark */}
      <Link href="/app/upload" className="mb-8 px-2">
        <span className="text-[22px] font-extrabold tracking-tight text-white">
          AI_vBrain
        </span>
      </Link>

      {/* Primary nav */}
      <nav className="flex flex-1 flex-col gap-1">
        {PRIMARY.map((item) =>
          item.children ? (
            <div key={item.key}>
              <button
                onClick={() => setResultsOpen((v) => !v)}
                className={rowClass(pathname.startsWith("/app/results"))}
                style={{ width: "100%" }}
              >
                <Icon name={item.icon} stateful active={pathname.startsWith("/app/results")} size={20} />
                <span className="flex-1 text-left">{item.label}</span>
                <span
                  className={`text-xs transition-transform ${resultsOpen ? "rotate-90" : ""}`}
                >
                  ›
                </span>
              </button>
              {resultsOpen && (
                <div className="mt-1 flex flex-col gap-0.5 pl-11">
                  {item.children.map((c) => (
                    <Link
                      key={c.key}
                      href={c.href}
                      className={`rounded-md px-3 py-2 text-sm transition-colors ${
                        pathname === c.href
                          ? "bg-panel-card text-brand-lime font-medium"
                          : "text-muted hover:text-white"
                      }`}
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Link key={item.key} href={item.href!} className={rowClass(!!isActive(item.href))}>
              <Icon name={item.icon} stateful active={!!isActive(item.href)} size={20} />
              <span>{item.label}</span>
            </Link>
          )
        )}
      </nav>

      {/* Bottom pinned */}
      <div className="mt-4 flex flex-col gap-1 border-t border-panel-border/60 pt-4">
        {BOTTOM.map((item) => (
          <Link key={item.key} href={item.href!} className={rowClass(!!isActive(item.href))}>
            <Icon name={item.icon} stateful active={!!isActive(item.href)} size={20} />
            <span>{item.label}</span>
          </Link>
        ))}
        <button onClick={logout} className={rowClass(false)} style={{ width: "100%" }}>
          <Icon name="logout" stateful active={false} size={20} />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
