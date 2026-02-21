"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Eye,
  Calendar,
  FileText,
  Search,
  Droplets,
  BarChart3,
  Radar,
  FolderOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  phase?: string;
  disabled?: boolean;
}

const mainNavItems: NavItem[] = [
  {
    label: "Command Center",
    href: "/command-center",
    icon: LayoutDashboard,
  },
  {
    label: "Creator Vision",
    href: "/creator-vision",
    icon: Eye,
  },
  {
    label: "Strategy",
    href: "/strategy",
    icon: Calendar,
  },
  {
    label: "Scripting",
    href: "/scripting",
    icon: FileText,
  },
  {
    label: "Research",
    href: "/research",
    icon: Search,
    phase: "Phase 2",
    disabled: true,
  },
  {
    label: "Reservoir",
    href: "/reservoir",
    icon: Droplets,
    phase: "Phase 2",
    disabled: true,
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    phase: "Phase 3",
    disabled: true,
  },
  {
    label: "Radar",
    href: "/radar",
    icon: Radar,
    phase: "Phase 4",
    disabled: true,
  },
  {
    label: "Assets",
    href: "/assets",
    icon: FolderOpen,
    phase: "Phase 4",
    disabled: true,
  },
];

const bottomNavItems: NavItem[] = [
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

const COLLAPSED_KEY = "genesis-sidebar-collapsed";

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  // Load collapsed state from localStorage
  React.useEffect(() => {
    const stored = localStorage.getItem(COLLAPSED_KEY);
    if (stored !== null) {
      setCollapsed(stored === "true");
    }
  }, []);

  const toggleCollapsed = () => {
    const newValue = !collapsed;
    setCollapsed(newValue);
    localStorage.setItem(COLLAPSED_KEY, String(newValue));
  };

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col border-r border-border bg-card transition-all duration-200",
        collapsed ? "w-16" : "w-60"
      )}
    >
      {/* Logo */}
      <div className="flex h-14 items-center border-b border-border px-4">
        <Link href="/command-center" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
            G
          </div>
          {!collapsed && (
            <span className="text-lg font-semibold tracking-tight">
              Genesis
            </span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 py-2">
        <TooltipProvider>
          <nav className="flex flex-col gap-1 px-2">
            {mainNavItems.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed={collapsed}
              />
            ))}
          </nav>
        </TooltipProvider>
      </ScrollArea>

      {/* Bottom section */}
      <div className="px-2 pb-2">
        <Separator className="mb-2" />
        <TooltipProvider>
          <nav className="flex flex-col gap-1">
            {bottomNavItems.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed={collapsed}
              />
            ))}
          </nav>
        </TooltipProvider>

        {/* Collapse toggle */}
        <button
          onClick={toggleCollapsed}
          className="mt-2 flex w-full items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>
    </aside>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const isActive = pathname.startsWith(item.href);
  const Icon = item.icon;

  const linkContent = (
    <div
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        isActive
          ? "bg-accent text-accent-foreground"
          : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground",
        item.disabled && "opacity-50 cursor-not-allowed",
        collapsed && "justify-center px-2"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {item.phase && (
            <Badge
              variant="secondary"
              className="ml-auto text-[10px] px-1.5 py-0"
            >
              {item.phase}
            </Badge>
          )}
        </>
      )}
    </div>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {item.disabled ? (
            <div>{linkContent}</div>
          ) : (
            <Link href={item.href}>{linkContent}</Link>
          )}
        </TooltipTrigger>
        <TooltipContent side="right">
          <span>{item.label}</span>
          {item.phase && (
            <span className="ml-2 text-muted-foreground">({item.phase})</span>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  if (item.disabled) {
    return <div>{linkContent}</div>;
  }

  return <Link href={item.href}>{linkContent}</Link>;
}
