"use client";

import { useState, useEffect } from "react";
import {
  User,
  FileText,
  Bell,
  Link2,
  Youtube,
  Instagram,
  Music2,
  Save,
  Check,
  Loader2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";

// ── Constants ───────────────────────────────────────────────

const TIMEZONES = [
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "America/Anchorage", label: "Alaska Time (AKT)" },
  { value: "Pacific/Honolulu", label: "Hawaii Time (HT)" },
  { value: "America/Toronto", label: "Eastern Canada" },
  { value: "America/Vancouver", label: "Pacific Canada" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Central Europe (CET)" },
  { value: "Europe/Berlin", label: "Berlin (CET)" },
  { value: "Europe/Moscow", label: "Moscow (MSK)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)" },
  { value: "Australia/Sydney", label: "Sydney (AEST)" },
  { value: "Australia/Melbourne", label: "Melbourne (AEST)" },
  { value: "Pacific/Auckland", label: "Auckland (NZST)" },
  { value: "America/Sao_Paulo", label: "Sao Paulo (BRT)" },
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)" },
];

const DAYS_OF_WEEK = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const MISSION_FIELDS = [
  { key: "attract", label: "Attract", color: "bg-attract" },
  { key: "nurture", label: "Nurture", color: "bg-nurture" },
  { key: "position", label: "Position", color: "bg-position" },
  { key: "convert", label: "Convert", color: "bg-convert" },
] as const;

// ── Local storage helpers ───────────────────────────────────

interface ContentDefaults {
  missionRatios: { attract: number; nurture: number; position: number; convert: number };
  postingDays: string[];
}

interface NotificationPrefs {
  burnoutAlerts: boolean;
  postingReminders: boolean;
}

function loadContentDefaults(): ContentDefaults {
  if (typeof window === "undefined") {
    return {
      missionRatios: { attract: 40, nurture: 25, position: 25, convert: 10 },
      postingDays: ["mon", "wed", "fri"],
    };
  }
  try {
    const raw = localStorage.getItem("genesis_content_defaults");
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse errors
  }
  return {
    missionRatios: { attract: 40, nurture: 25, position: 25, convert: 10 },
    postingDays: ["mon", "wed", "fri"],
  };
}

function saveContentDefaults(defaults: ContentDefaults) {
  localStorage.setItem("genesis_content_defaults", JSON.stringify(defaults));
}

function loadNotificationPrefs(): NotificationPrefs {
  if (typeof window === "undefined") {
    return { burnoutAlerts: true, postingReminders: true };
  }
  try {
    const raw = localStorage.getItem("genesis_notification_prefs");
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse errors
  }
  return { burnoutAlerts: true, postingReminders: true };
}

function saveNotificationPrefs(prefs: NotificationPrefs) {
  localStorage.setItem("genesis_notification_prefs", JSON.stringify(prefs));
}

// ── Main Page ───────────────────────────────────────────────

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your account, integrations, and preferences.
        </p>
      </div>

      <div className="grid gap-6">
        <ProfileSection />
        <ContentDefaultsSection />
        <NotificationSection />
        <IntegrationsSection />
      </div>
    </div>
  );
}

// ── Profile Section ─────────────────────────────────────────

function ProfileSection() {
  const profileQuery = trpc.settings.getProfile.useQuery();
  const updateMutation = trpc.settings.updateProfile.useMutation({
    onSuccess: () => {
      profileQuery.refetch();
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    },
  });

  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );

  // Populate form when data loads
  useEffect(() => {
    if (profileQuery.data) {
      setName(profileQuery.data.name ?? "");
      setTimezone(profileQuery.data.timezone ?? "America/New_York");
    }
  }, [profileQuery.data]);

  const handleSave = () => {
    setSaveStatus("saving");
    updateMutation.mutate({
      name: name.trim() || undefined,
      timezone: timezone || undefined,
    });
  };

  if (profileQuery.isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <User className="h-5 w-5" />
          Profile
        </CardTitle>
        <CardDescription>
          Your personal information and regional settings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="settings-name">Name</Label>
          <Input
            id="settings-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaveStatus("idle");
            }}
            placeholder="Your name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="settings-email">Email</Label>
          <Input
            id="settings-email"
            value={profileQuery.data?.email ?? ""}
            disabled
            className="bg-muted"
          />
          <p className="text-xs text-muted-foreground">
            Email cannot be changed. It is linked to your sign-in method.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="settings-timezone">Timezone</Label>
          <Select
            id="settings-timezone"
            value={timezone}
            onChange={(e) => {
              setTimezone(e.target.value);
              setSaveStatus("idle");
            }}
          >
            {TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </Select>
        </div>

        {updateMutation.error && (
          <p className="text-sm text-destructive">
            {updateMutation.error.message}
          </p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="gap-2"
        >
          {saveStatus === "saving" || updateMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : saveStatus === "saved" ? (
            <>
              <Check className="h-4 w-4" />
              Saved
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Profile
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}

// ── Content Defaults Section ────────────────────────────────

function ContentDefaultsSection() {
  const [defaults, setDefaults] = useState<ContentDefaults>(
    loadContentDefaults
  );
  const [localSaved, setLocalSaved] = useState(false);

  const total =
    defaults.missionRatios.attract +
    defaults.missionRatios.nurture +
    defaults.missionRatios.position +
    defaults.missionRatios.convert;
  const isValid = total === 100;

  const handleRatioChange = (
    key: keyof ContentDefaults["missionRatios"],
    value: number
  ) => {
    setDefaults((prev) => ({
      ...prev,
      missionRatios: { ...prev.missionRatios, [key]: value },
    }));
    setLocalSaved(false);
  };

  const toggleDay = (dayKey: string) => {
    setDefaults((prev) => {
      const days = prev.postingDays.includes(dayKey)
        ? prev.postingDays.filter((d) => d !== dayKey)
        : [...prev.postingDays, dayKey];
      return { ...prev, postingDays: days };
    });
    setLocalSaved(false);
  };

  const handleSave = () => {
    saveContentDefaults(defaults);
    setLocalSaved(true);
    setTimeout(() => setLocalSaved(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText className="h-5 w-5" />
          Content Defaults
        </CardTitle>
        <CardDescription>
          Default mission ratio targets and posting schedule. These are stored
          locally and will be used as defaults when creating new content.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Mission Ratio Inputs */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Mission Ratios</Label>
            <Badge
              variant={isValid ? "default" : "destructive"}
              className="text-xs"
            >
              Total: {total}%{isValid ? "" : " (must be 100%)"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {MISSION_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <div
                    className={cn("h-3 w-3 rounded-full", field.color)}
                  />
                  <Label
                    htmlFor={`ratio-${field.key}`}
                    className="text-xs"
                  >
                    {field.label}
                  </Label>
                </div>
                <div className="relative">
                  <Input
                    id={`ratio-${field.key}`}
                    type="number"
                    min={0}
                    max={100}
                    value={defaults.missionRatios[field.key]}
                    onChange={(e) =>
                      handleRatioChange(
                        field.key,
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className="pr-7"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    %
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Visual ratio bar */}
          {isValid && (
            <div className="flex h-2 overflow-hidden rounded-full">
              {MISSION_FIELDS.map((field) => {
                const pct = defaults.missionRatios[field.key];
                if (pct === 0) return null;
                return (
                  <div
                    key={field.key}
                    className={cn(field.color)}
                    style={{ width: `${pct}%` }}
                    title={`${field.label}: ${pct}%`}
                  />
                );
              })}
            </div>
          )}
        </div>

        <Separator />

        {/* Posting Days */}
        <div className="space-y-3">
          <Label>Default Posting Days</Label>
          <div className="flex flex-wrap gap-2">
            {DAYS_OF_WEEK.map((day) => {
              const active = defaults.postingDays.includes(day.key);
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => toggleDay(day.key)}
                  className={cn(
                    "flex h-10 w-12 items-center justify-center rounded-md border text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {defaults.postingDays.length === 0
              ? "No default posting days selected"
              : `${defaults.postingDays.length} day${defaults.postingDays.length !== 1 ? "s" : ""} per week`}
          </p>
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={handleSave} disabled={!isValid} className="gap-2">
          {localSaved ? (
            <>
              <Check className="h-4 w-4" />
              Saved
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Defaults
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}

// ── Notification Section ────────────────────────────────────

function NotificationSection() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(
    loadNotificationPrefs
  );

  const toggle = (key: keyof NotificationPrefs) => {
    setPrefs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      saveNotificationPrefs(updated);
      return updated;
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bell className="h-5 w-5" />
          Notification Preferences
        </CardTitle>
        <CardDescription>
          Control which notifications and alerts you receive. These preferences
          are stored locally.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Burnout Alerts</p>
            <p className="text-xs text-muted-foreground">
              Get notified when the system detects burnout signals like posting
              gaps or sentiment changes
            </p>
          </div>
          <ToggleSwitch
            checked={prefs.burnoutAlerts}
            onToggle={() => toggle("burnoutAlerts")}
          />
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Posting Reminders</p>
            <p className="text-xs text-muted-foreground">
              Receive reminders when you have content scheduled or when your
              posting gap grows
            </p>
          </div>
          <ToggleSwitch
            checked={prefs.postingReminders}
            onToggle={() => toggle("postingReminders")}
          />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Toggle Switch ───────────────────────────────────────────

function ToggleSwitch({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        checked ? "bg-primary" : "bg-muted"
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}

// ── Integrations Section ────────────────────────────────────

interface IntegrationItemConfig {
  key: "youtube" | "instagram" | "tiktok";
  name: string;
  icon: typeof Youtube;
  description: string;
}

const INTEGRATION_ITEMS: IntegrationItemConfig[] = [
  {
    key: "youtube",
    name: "YouTube",
    icon: Youtube,
    description:
      "Connect your YouTube channel for analytics, retention curves, and performance tracking.",
  },
  {
    key: "instagram",
    name: "Instagram",
    icon: Instagram,
    description:
      "Link your Instagram account for content analytics and engagement data.",
  },
  {
    key: "tiktok",
    name: "TikTok",
    icon: Music2,
    description:
      "Connect TikTok for cross-platform analytics and content performance.",
  },
];

function IntegrationsSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Link2 className="h-5 w-5" />
          Integrations
        </CardTitle>
        <CardDescription>
          Connect your social media accounts for cross-platform analytics and
          content management.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {INTEGRATION_ITEMS.map((integration) => (
          <IntegrationRow key={integration.key} config={integration} />
        ))}
      </CardContent>
    </Card>
  );
}

function IntegrationRow({ config }: { config: IntegrationItemConfig }) {
  const Icon = config.icon;

  // Status queries
  const statusQuery = trpc.integrations[config.key].getStatus.useQuery(
    undefined,
    { retry: false }
  );

  // Auth URL mutation
  const authUrlMutation =
    trpc.integrations[config.key].getAuthUrl.useMutation({
      onSuccess: (data) => {
        if (data?.url) {
          window.location.href = data.url;
        }
      },
    });

  // Disconnect mutation
  const disconnectMutation =
    trpc.integrations[config.key].disconnect.useMutation({
      onSuccess: () => {
        statusQuery.refetch();
      },
    });

  const isConnected = statusQuery.data?.connected === true;
  const isStatusLoading = statusQuery.isLoading;
  const isConnecting = authUrlMutation.isPending;
  const isDisconnecting = disconnectMutation.isPending;

  const handleConnect = () => {
    authUrlMutation.mutate();
  };

  const handleDisconnect = () => {
    disconnectMutation.mutate();
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-lg",
            isConnected ? "bg-green-100" : "bg-muted"
          )}
        >
          <Icon
            className={cn(
              "h-5 w-5",
              isConnected ? "text-green-600" : "text-muted-foreground"
            )}
          />
        </div>
        <div>
          <p className="text-sm font-medium">{config.name}</p>
          <p className="text-xs text-muted-foreground">
            {config.description}
          </p>
          {statusQuery.data?.accountName && (
            <p className="mt-0.5 text-xs text-foreground">
              Connected as{" "}
              <span className="font-medium">
                {statusQuery.data.accountName}
              </span>
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {isStatusLoading ? (
          <>
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-md" />
          </>
        ) : isConnected ? (
          <>
            <Badge
              variant="default"
              className="bg-green-600 text-[10px] hover:bg-green-600"
            >
              Connected
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              disabled={isDisconnecting}
            >
              {isDisconnecting ? (
                <>
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ...
                </>
              ) : (
                "Disconnect"
              )}
            </Button>
          </>
        ) : (
          <>
            <Badge variant="outline" className="text-[10px]">
              Not Connected
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={handleConnect}
              disabled={isConnecting}
            >
              {isConnecting ? (
                <>
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ...
                </>
              ) : (
                "Connect"
              )}
            </Button>
          </>
        )}
        {(authUrlMutation.error || disconnectMutation.error) && (
          <p className="text-xs text-destructive">
            {authUrlMutation.error?.message ??
              disconnectMutation.error?.message}
          </p>
        )}
      </div>
    </div>
  );
}
