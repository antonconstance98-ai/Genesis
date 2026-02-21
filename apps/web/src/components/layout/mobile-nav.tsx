"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Eye,
  Calendar,
  FileText,
  MoreHorizontal,
  Search,
  Droplets,
  BarChart3,
  Radar,
  FolderOpen,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  phase?: string;
  disabled?: boolean;
}

const primaryItems: NavItem[] = [
  { label: "Command", href: "/command-center", icon: LayoutDashboard },
  { label: "Vision", href: "/creator-vision", icon: Eye },
  { label: "Strategy", href: "/strategy", icon: Calendar },
  { label: "Scripting", href: "/scripting", icon: FileText },
];

const moreItems: NavItem[] = [
  { label: "Research", href: "/research", icon: Search, phase: "Phase 2", disabled: true },
  { label: "Reservoir", href: "/reservoir", icon: Droplets, phase: "Phase 2", disabled: true },
  { label: "Analytics", href: "/analytics", icon: BarChart3, phase: "Phase 3", disabled: true },
  { label: "Radar", href: "/radar", icon: Radar, phase: "Phase 4", disabled: true },
  { label: "Assets", href: "/assets", icon: FolderOpen, phase: "Phase 4", disabled: true },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);

  // Close sheet on navigation
  React.useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Bottom navigation bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden h-16 items-center justify-around border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {primaryItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-1 text-xs transition-colors",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* More button */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "flex flex-col items-center gap-0.5 px-3 py-1 text-xs transition-colors",
            moreOpen ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* More sheet (slide up from bottom) */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMoreOpen(false)}
          />

          {/* Sheet */}
          <div className="absolute bottom-0 left-0 right-0 rounded-t-xl border-t border-border bg-background p-4 pb-8">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold">More</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-col gap-1">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname.startsWith(item.href);

                if (item.disabled) {
                  return (
                    <div
                      key={item.href}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted-foreground opacity-50"
                    >
                      <Icon className="h-5 w-5" />
                      <span className="flex-1">{item.label}</span>
                      {item.phase && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {item.phase}
                        </Badge>
                      )}
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="flex-1">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
