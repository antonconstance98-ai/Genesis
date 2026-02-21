"use client";

import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission } from "@genesis/shared";
import { AlertTriangle } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// ── Mission config ──────────────────────────────────────────

const MISSIONS: {
  key: ContentMission;
  label: string;
  colorClass: string;
  bgClass: string;
  recommended: number;
}[] = [
  {
    key: ContentMission.ATTRACT,
    label: "Attract",
    colorClass: "bg-attract",
    bgClass: "bg-attract/20",
    recommended: 0.4,
  },
  {
    key: ContentMission.NURTURE,
    label: "Nurture",
    colorClass: "bg-nurture",
    bgClass: "bg-nurture/20",
    recommended: 0.25,
  },
  {
    key: ContentMission.POSITION,
    label: "Position",
    colorClass: "bg-position",
    bgClass: "bg-position/20",
    recommended: 0.2,
  },
  {
    key: ContentMission.CONVERT,
    label: "Convert",
    colorClass: "bg-convert",
    bgClass: "bg-convert/20",
    recommended: 0.15,
  },
];

// ── Layout ─────────────────────────────────────────────────

export default function StrategyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetch all content pieces from the last 30 days for balance trackers
  const thirtyDaysAgo = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString();
  }, []);

  const contentQuery = trpc.contentPieces.list.useQuery({
    since: thirtyDaysAgo,
  });
  const pillarsQuery = trpc.pillars.list.useQuery();

  const pieces = contentQuery.data ?? [];
  const pillars = pillarsQuery.data ?? [];

  // Compute mission distribution
  const missionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of MISSIONS) {
      counts[m.key] = 0;
    }
    for (const piece of pieces) {
      if (piece.mission && counts[piece.mission] !== undefined) {
        counts[piece.mission]++;
      }
    }
    return counts;
  }, [pieces]);

  const totalMissionPieces = useMemo(
    () => Object.values(missionCounts).reduce((a, b) => a + b, 0),
    [missionCounts]
  );

  // Compute pillar distribution
  const pillarCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pillars) {
      counts[p.id] = 0;
    }
    for (const piece of pieces) {
      if (piece.pillarId && counts[piece.pillarId] !== undefined) {
        counts[piece.pillarId]++;
      }
    }
    return counts;
  }, [pieces, pillars]);

  const totalPillarPieces = useMemo(
    () => Object.values(pillarCounts).reduce((a, b) => a + b, 0),
    [pillarCounts]
  );

  const isLoading = contentQuery.isLoading || pillarsQuery.isLoading;

  return (
    <div className="flex flex-col gap-6 xl:flex-row">
      {/* Main content area */}
      <div className="min-w-0 flex-1">{children}</div>

      {/* Balance trackers sidebar */}
      <div className="w-full shrink-0 space-y-4 xl:w-80">
        {/* Mission Balance Tracker */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Mission Balance</CardTitle>
            <p className="text-xs text-muted-foreground">
              Last 30 days
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {MISSIONS.map((m) => {
                  const count = missionCounts[m.key] ?? 0;
                  const pct =
                    totalMissionPieces > 0
                      ? (count / totalMissionPieces) * 100
                      : 0;
                  const offBy = Math.abs(pct / 100 - m.recommended);
                  const isOff = totalMissionPieces > 0 && offBy > 0.15;

                  return (
                    <div key={m.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium">
                          <span
                            className={cn(
                              "inline-block h-2.5 w-2.5 rounded-full",
                              m.colorClass
                            )}
                          />
                          {m.label}
                          {isOff && (
                            <AlertTriangle className="h-3 w-3 text-amber-500" />
                          )}
                        </span>
                        <span className="text-muted-foreground">
                          {Math.round(pct)}% ({count})
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full transition-all", m.colorClass)}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <p className="pt-1 text-[10px] text-muted-foreground">
                  Recommended: 40% Attract / 25% Nurture / 20% Position / 15%
                  Convert
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Pillar Balance Tracker */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Pillar Balance</CardTitle>
            <p className="text-xs text-muted-foreground">
              Last 30 days
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : pillars.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No pillars defined yet. Set them up in Creator Vision.
              </p>
            ) : (
              pillars.map((pillar) => {
                const count = pillarCounts[pillar.id] ?? 0;
                const pct =
                  totalPillarPieces > 0
                    ? (count / totalPillarPieces) * 100
                    : 0;

                return (
                  <div key={pillar.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: pillar.color ?? "#3b82f6",
                          }}
                        />
                        {pillar.name}
                      </span>
                      <span className="text-muted-foreground">
                        {Math.round(pct)}% ({count})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(pct, 100)}%`,
                          backgroundColor: pillar.color ?? "#3b82f6",
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
