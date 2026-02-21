"use client";

import { useState, useCallback, useRef, useMemo } from "react";
import { cn } from "@/lib/utils";

interface RetentionChartProps {
  data: number[];
  averageRetention?: number;
  highlights?: { position: number; label: string }[];
  className?: string;
}

const CHART_HEIGHT = 200;
const PADDING_TOP = 16;
const PADDING_BOTTOM = 28;
const PADDING_LEFT = 44;
const PADDING_RIGHT = 16;

export function RetentionChart({
  data,
  averageRetention,
  highlights,
  className,
}: RetentionChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    value: number;
    percent: number;
  } | null>(null);

  const chartWidth = 600; // will be scaled via viewBox
  const drawWidth = chartWidth - PADDING_LEFT - PADDING_RIGHT;
  const drawHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;

  // Build the SVG path from data points
  const { linePath, areaPath, points } = useMemo(() => {
    if (data.length === 0) return { linePath: "", areaPath: "", points: [] };

    const pts = data.map((value, i) => {
      const x = PADDING_LEFT + (i / Math.max(data.length - 1, 1)) * drawWidth;
      const y = PADDING_TOP + (1 - Math.min(Math.max(value, 0), 1)) * drawHeight;
      return { x, y, value };
    });

    const lineSegments = pts.map((p, i) => (i === 0 ? `M ${p.x},${p.y}` : `L ${p.x},${p.y}`));
    const line = lineSegments.join(" ");

    // Area path: close along the bottom
    const area =
      line +
      ` L ${pts[pts.length - 1].x},${PADDING_TOP + drawHeight}` +
      ` L ${pts[0].x},${PADDING_TOP + drawHeight} Z`;

    return { linePath: line, areaPath: area, points: pts };
  }, [data, drawWidth, drawHeight]);

  // Average retention line y position
  const avgY = averageRetention != null
    ? PADDING_TOP + (1 - Math.min(Math.max(averageRetention, 0), 1)) * drawHeight
    : null;

  // X axis labels
  const xLabels = [
    { pct: 0, label: "0%" },
    { pct: 25, label: "25%" },
    { pct: 50, label: "50%" },
    { pct: 75, label: "75%" },
    { pct: 100, label: "100%" },
  ];

  // Y axis labels
  const yLabels = [
    { pct: 0, label: "0%" },
    { pct: 25, label: "25%" },
    { pct: 50, label: "50%" },
    { pct: 75, label: "75%" },
    { pct: 100, label: "100%" },
  ];

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!svgRef.current || data.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const svgWidth = rect.width;

      // Convert mouse position to SVG coordinate space
      const svgX = (mouseX / svgWidth) * chartWidth;
      const relX = svgX - PADDING_LEFT;
      const fraction = relX / drawWidth;

      if (fraction < -0.02 || fraction > 1.02) {
        setTooltip(null);
        return;
      }

      const clampedFraction = Math.min(Math.max(fraction, 0), 1);
      const index = Math.round(clampedFraction * (data.length - 1));
      const value = data[index];
      const point = points[index];

      if (point) {
        setTooltip({
          x: point.x,
          y: point.y,
          value,
          percent: (index / (data.length - 1)) * 100,
        });
      }
    },
    [data, points, drawWidth, chartWidth]
  );

  const handleMouseLeave = useCallback(() => {
    setTooltip(null);
  }, []);

  if (data.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-sm text-muted-foreground",
          className
        )}
        style={{ height: CHART_HEIGHT }}
      >
        No retention data available
      </div>
    );
  }

  return (
    <div className={cn("relative w-full", className)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
        className="w-full"
        style={{ height: CHART_HEIGHT }}
        preserveAspectRatio="none"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <defs>
          <linearGradient id="retention-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yLabels.map(({ pct }) => {
          const y = PADDING_TOP + (1 - pct / 100) * drawHeight;
          return (
            <line
              key={`grid-y-${pct}`}
              x1={PADDING_LEFT}
              y1={y}
              x2={PADDING_LEFT + drawWidth}
              y2={y}
              stroke="hsl(var(--border))"
              strokeWidth={0.5}
            />
          );
        })}

        {/* Y axis labels */}
        {yLabels.map(({ pct, label }) => {
          const y = PADDING_TOP + (1 - pct / 100) * drawHeight;
          return (
            <text
              key={`label-y-${pct}`}
              x={PADDING_LEFT - 8}
              y={y + 3}
              textAnchor="end"
              fontSize={10}
              fill="hsl(var(--muted-foreground))"
            >
              {label}
            </text>
          );
        })}

        {/* X axis labels */}
        {xLabels.map(({ pct, label }) => {
          const x = PADDING_LEFT + (pct / 100) * drawWidth;
          return (
            <text
              key={`label-x-${pct}`}
              x={x}
              y={CHART_HEIGHT - 4}
              textAnchor="middle"
              fontSize={10}
              fill="hsl(var(--muted-foreground))"
            >
              {label}
            </text>
          );
        })}

        {/* Area fill */}
        <path d={areaPath} fill="url(#retention-fill)" />

        {/* Main line */}
        <path
          d={linePath}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Average retention line */}
        {avgY != null && (
          <>
            <line
              x1={PADDING_LEFT}
              y1={avgY}
              x2={PADDING_LEFT + drawWidth}
              y2={avgY}
              stroke="hsl(var(--destructive))"
              strokeWidth={1}
              strokeDasharray="6 4"
              opacity={0.7}
            />
            <text
              x={PADDING_LEFT + drawWidth + 4}
              y={avgY + 3}
              fontSize={9}
              fill="hsl(var(--destructive))"
            >
              Avg
            </text>
          </>
        )}

        {/* Highlight points */}
        {highlights?.map((h, i) => {
          const idx = Math.round(
            (h.position / 100) * (data.length - 1)
          );
          const point = points[idx];
          if (!point) return null;
          return (
            <g key={`highlight-${i}`}>
              <circle
                cx={point.x}
                cy={point.y}
                r={4}
                fill="hsl(var(--destructive))"
                stroke="hsl(var(--background))"
                strokeWidth={1.5}
              />
              <text
                x={point.x}
                y={point.y - 10}
                textAnchor="middle"
                fontSize={9}
                fill="hsl(var(--destructive))"
                fontWeight={600}
              >
                {h.label}
              </text>
            </g>
          );
        })}

        {/* Tooltip indicator */}
        {tooltip && (
          <>
            <line
              x1={tooltip.x}
              y1={PADDING_TOP}
              x2={tooltip.x}
              y2={PADDING_TOP + drawHeight}
              stroke="hsl(var(--foreground))"
              strokeWidth={0.5}
              opacity={0.4}
              strokeDasharray="3 3"
            />
            <circle
              cx={tooltip.x}
              cy={tooltip.y}
              r={4}
              fill="hsl(var(--primary))"
              stroke="hsl(var(--background))"
              strokeWidth={2}
            />
          </>
        )}
      </svg>

      {/* Tooltip label */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
          style={{
            left: `${(tooltip.x / chartWidth) * 100}%`,
            top: `${tooltip.y - 8}px`,
            transform: "translate(-50%, -100%)",
          }}
        >
          <span className="font-semibold">{(tooltip.value * 100).toFixed(1)}%</span>
          <span className="ml-1 text-muted-foreground">
            at {tooltip.percent.toFixed(0)}%
          </span>
        </div>
      )}
    </div>
  );
}
