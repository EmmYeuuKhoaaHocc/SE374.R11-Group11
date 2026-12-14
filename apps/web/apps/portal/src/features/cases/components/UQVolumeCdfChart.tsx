import { useState, useId, useMemo } from "react";
import { useTranslation } from "@neuroscan/i18n";
import { Button, Badge } from "@neuroscan/ui";
import type { UQMetrics, UQVolumeMetric } from "../api/cases.api";
import styles from "./UQVolumeCdfChart.module.css";

export interface UQVolumeCdfChartProps {
  metrics: UQMetrics;
}

type TumorRegion = "WT" | "TC" | "ET";
type ChartMode = "percentile_vs_volume" | "cdf_probability";

interface RegionHoverValue {
  region: TumorRegion;
  volume: number;
  percentile: number;
  x: number;
  y: number;
}

interface HoverInfo {
  percentile: number;
  x: number;
  regionValues: RegionHoverValue[];
}

const REGION_CONFIG: Record<
  TumorRegion,
  { name: string; color: string; bgColor: string; borderColor: string; labelKey: string }
> = {
  WT: {
    name: "Whole Tumor (WT)",
    color: "#1e88e5",
    bgColor: "rgba(30, 136, 229, 0.12)",
    borderColor: "#90caf9",
    labelKey: "features.cases.wholeTumor",
  },
  TC: {
    name: "Tumor Core (TC)",
    color: "#e53935",
    bgColor: "rgba(229, 57, 53, 0.12)",
    borderColor: "#ef9a9a",
    labelKey: "features.cases.tumorCore",
  },
  ET: {
    name: "Enhancing Tumor (ET)",
    color: "#f57f17",
    bgColor: "rgba(245, 127, 23, 0.12)",
    borderColor: "#fff59d",
    labelKey: "features.cases.enhancingTumor",
  },
};

export function UQVolumeCdfChart({ metrics }: UQVolumeCdfChartProps) {
  const { t } = useTranslation();
  const filterId = useId();

  const [activeRegion, setActiveRegion] = useState<TumorRegion | "ALL">("ALL");
  const [chartMode, setChartMode] = useState<ChartMode>("percentile_vs_volume");
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);

  const volumesData = metrics.volumes_cm3;
  if (!volumesData) return null;

  // SVG Dimensions & Margins
  const svgWidth = 860;
  const svgHeight = 320;
  const margin = { top: 20, right: 30, bottom: 45, left: 60 };
  const chartWidth = svgWidth - margin.left - margin.right;
  const chartHeight = svgHeight - margin.top - margin.bottom;

  // Filter available regions
  const availableRegions: TumorRegion[] = useMemo(() => {
    const list: TumorRegion[] = [];
    if (volumesData.WT?.volumes_cm3?.length) list.push("WT");
    if (volumesData.TC?.volumes_cm3?.length) list.push("TC");
    if (volumesData.ET?.volumes_cm3?.length) list.push("ET");
    return list;
  }, [volumesData]);

  const displayedRegions: TumorRegion[] = useMemo(() => {
    if (activeRegion === "ALL") return availableRegions;
    return availableRegions.includes(activeRegion) ? [activeRegion] : [];
  }, [activeRegion, availableRegions]);

  // Compute Volume Min and Max
  const { minVolume, maxVolume } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;

    displayedRegions.forEach((reg) => {
      const metric = volumesData[reg];
      if (!metric) return;
      metric.volumes_cm3.forEach((v) => {
        if (v < min) min = v;
        if (v > max) max = v;
      });
    });

    if (!isFinite(min) || !isFinite(max)) {
      return { minVolume: 0, maxVolume: 100 };
    }

    // Add 8% padding
    const range = max - min || 10;
    return {
      minVolume: Math.max(0, Math.floor(min - range * 0.05)),
      maxVolume: Math.ceil(max + range * 0.08),
    };
  }, [displayedRegions, volumesData]);

  // Convert (percentile, volume) to SVG coordinates
  function getCoordinates(percentile: number, volume: number): { x: number; y: number } {
    if (chartMode === "percentile_vs_volume") {
      // X = Percentile (1..99), Y = Volume (minVolume..maxVolume)
      const x = margin.left + ((percentile - 1) / 98) * chartWidth;
      const volRatio = (volume - minVolume) / (maxVolume - minVolume || 1);
      const y = margin.top + chartHeight - volRatio * chartHeight;
      return { x, y };
    } else {
      // CDF Mode: X = Volume (minVolume..maxVolume), Y = Cumulative Probability (0..1)
      const volRatio = (volume - minVolume) / (maxVolume - minVolume || 1);
      const x = margin.left + volRatio * chartWidth;
      const probRatio = percentile / 100;
      const y = margin.top + chartHeight - probRatio * chartHeight;
      return { x, y };
    }
  }

  // Render SVG Paths for each region
  const regionPaths = useMemo(() => {
    return displayedRegions.map((region) => {
      const metric = volumesData[region] as UQVolumeMetric;
      const points: { p: number; v: number; x: number; y: number }[] = [];

      for (let i = 0; i < metric.percentiles.length; i++) {
        const p = metric.percentiles[i];
        const v = metric.volumes_cm3[i];
        const coords = getCoordinates(p, v);
        points.push({ p, v, x: coords.x, y: coords.y });
      }

      // Generate Line Path
      const lineD = points.reduce((acc, pt, idx) => {
        return idx === 0 ? `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}` : `${acc} L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      }, "");

      // Generate Shaded Area Path (between P05 and P95)
      const p05Idx = metric.percentiles.findIndex((p) => p >= 5);
      const p95Idx = metric.percentiles.findIndex((p) => p >= 95);
      let areaD = "";

      if (p05Idx !== -1 && p95Idx !== -1 && p95Idx > p05Idx) {
        const subPoints = points.slice(p05Idx, p95Idx + 1);
        const baselineY = margin.top + chartHeight;
        if (subPoints.length > 0) {
          const start = subPoints[0];
          const end = subPoints[subPoints.length - 1];
          areaD =
            `M ${start.x.toFixed(1)} ${baselineY} ` +
            subPoints.map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ") +
            ` L ${end.x.toFixed(1)} ${baselineY} Z`;
        }
      }

      // Coordinates for Median (P50)
      const p50Idx = metric.percentiles.findIndex((p) => p >= 50);
      const p50Point = p50Idx !== -1 ? points[p50Idx] : points[Math.floor(points.length / 2)];

      return {
        region,
        points,
        lineD,
        areaD,
        p50Point,
        config: REGION_CONFIG[region],
        metric,
      };
    });
  }, [displayedRegions, volumesData, chartMode, minVolume, maxVolume, chartWidth, chartHeight]);

  // Handle Mouse Hover on SVG: simultaneously evaluate all displayed regions
  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    if (!volumesData) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * svgWidth;

    if (mouseX < margin.left || mouseX > margin.left + chartWidth) {
      setHoverInfo(null);
      return;
    }

    if (chartMode === "percentile_vs_volume") {
      const ratio = (mouseX - margin.left) / chartWidth;
      const targetPercentile = Math.max(1, Math.min(99, Math.round(1 + ratio * 98)));
      const regionValues: RegionHoverValue[] = [];

      displayedRegions.forEach((reg) => {
        const metric = volumesData[reg];
        if (!metric) return;
        const idx = metric.percentiles.findIndex((p) => p >= targetPercentile);
        const actualIdx = idx !== -1 ? idx : 0;
        const p = metric.percentiles[actualIdx];
        const v = metric.volumes_cm3[actualIdx];
        const coords = getCoordinates(p, v);
        regionValues.push({
          region: reg,
          volume: v,
          percentile: p,
          x: coords.x,
          y: coords.y,
        });
      });

      if (regionValues.length > 0) {
        setHoverInfo({
          percentile: targetPercentile,
          x: margin.left + ((targetPercentile - 1) / 98) * chartWidth,
          regionValues,
        });
      }
    } else {
      // CDF Mode
      const ratio = (mouseX - margin.left) / chartWidth;
      const targetVol = minVolume + ratio * (maxVolume - minVolume);
      const regionValues: RegionHoverValue[] = [];

      displayedRegions.forEach((reg) => {
        const metric = volumesData[reg];
        if (!metric) return;
        let closestIdx = 0;
        let minDiff = Infinity;
        metric.volumes_cm3.forEach((v, idx) => {
          const diff = Math.abs(v - targetVol);
          if (diff < minDiff) {
            minDiff = diff;
            closestIdx = idx;
          }
        });
        const p = metric.percentiles[closestIdx];
        const v = metric.volumes_cm3[closestIdx];
        const coords = getCoordinates(p, v);
        regionValues.push({
          region: reg,
          volume: v,
          percentile: p,
          x: coords.x,
          y: coords.y,
        });
      });

      if (regionValues.length > 0) {
        setHoverInfo({
          percentile: regionValues[0].percentile,
          x: mouseX,
          regionValues,
        });
      }
    }
  }

  // Ticks for X and Y axes
  const xTicks = useMemo(() => {
    if (chartMode === "percentile_vs_volume") {
      return [1, 5, 25, 50, 75, 95, 99];
    } else {
      const count = 6;
      const step = (maxVolume - minVolume) / (count - 1);
      return Array.from({ length: count }, (_, i) => Math.round(minVolume + i * step));
    }
  }, [chartMode, minVolume, maxVolume]);

  const yTicks = useMemo(() => {
    if (chartMode === "percentile_vs_volume") {
      const count = 5;
      const step = (maxVolume - minVolume) / (count - 1);
      return Array.from({ length: count }, (_, i) => Math.round((minVolume + i * step) * 10) / 10);
    } else {
      return [0, 20, 40, 60, 80, 100];
    }
  }, [chartMode, minVolume, maxVolume]);

  return (
    <div className={styles.container}>
      {/* Header and Controls */}
      <div className={styles.header}>
        <div>
          <h4 className={styles.title}>
            {chartMode === "percentile_vs_volume"
              ? t("features.cases.percentileVsVolumeChart", "Biểu đồ Phân vị Thể tích UQ (Percentile vs Volume)")
              : t("features.cases.cdfProbabilityChart", "Hàm Phân phối Tích lũy Thể tích (Volume CDF Range)")}
          </h4>
          <p className={styles.subtitle}>
            {t("features.cases.cdfSubtitle", "Định lượng độ bất định (100 phân vị Monte Carlo) với dải tin cậy 90% (P05 - P95)")}
          </p>
        </div>

        <div className={styles.controls}>
          {/* Mode Switcher */}
          <div className={styles.segmentedWrapper}>
            <Button
              size="sm"
              variant={chartMode === "percentile_vs_volume" ? "primary" : "secondary"}
              onClick={() => setChartMode("percentile_vs_volume")}
            >
              {t("features.cases.percentileCurve", "Percentile (1-99%)")}
            </Button>
            <Button
              size="sm"
              variant={chartMode === "cdf_probability" ? "primary" : "secondary"}
              onClick={() => setChartMode("cdf_probability")}
            >
              {t("features.cases.cdfCurve", "CDF (0-100%)")}
            </Button>
          </div>

          {/* Region Tabs */}
          <div className={styles.segmentedWrapper}>
            <Button
              size="sm"
              variant={activeRegion === "ALL" ? "primary" : "secondary"}
              onClick={() => setActiveRegion("ALL")}
            >
              {t("features.cases.allRegions", "Tất cả")}
            </Button>
            {availableRegions.map((reg) => (
              <Button
                key={reg}
                size="sm"
                variant={activeRegion === reg ? "primary" : "secondary"}
                onClick={() => setActiveRegion(reg)}
              >
                {reg}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* SVG Canvas Box */}
      <div className={styles.chartBox}>
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className={styles.svgElement}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverInfo(null)}
        >
          <defs>
            {/* Shaded Area Gradients */}
            {displayedRegions.map((reg) => (
              <linearGradient key={`grad-${reg}`} id={`grad-${reg}-${filterId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={REGION_CONFIG[reg].color} stopOpacity="0.32" />
                <stop offset="100%" stopColor={REGION_CONFIG[reg].color} stopOpacity="0.04" />
              </linearGradient>
            ))}
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((val, idx) => {
            const y =
              chartMode === "percentile_vs_volume"
                ? margin.top + chartHeight - ((val - minVolume) / (maxVolume - minVolume || 1)) * chartHeight
                : margin.top + chartHeight - (val / 100) * chartHeight;

            return (
              <g key={`y-${idx}`}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={margin.left + chartWidth}
                  y2={y}
                  stroke="#f0f0f0"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={margin.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#8c8c8c"
                  fontFamily="sans-serif"
                >
                  {val}
                  {chartMode === "cdf_probability" ? "%" : ""}
                </text>
              </g>
            );
          })}

          {/* Vertical Grid Lines */}
          {xTicks.map((val, idx) => {
            const x =
              chartMode === "percentile_vs_volume"
                ? margin.left + ((val - 1) / 98) * chartWidth
                : margin.left + ((val - minVolume) / (maxVolume - minVolume || 1)) * chartWidth;

            return (
              <g key={`x-${idx}`}>
                <line
                  x1={x}
                  y1={margin.top}
                  x2={x}
                  y2={margin.top + chartHeight}
                  stroke="#f0f0f0"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={x}
                  y={margin.top + chartHeight + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#8c8c8c"
                  fontFamily="sans-serif"
                >
                  {val}
                  {chartMode === "percentile_vs_volume" ? "%" : ""}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={margin.left + chartWidth / 2}
            y={svgHeight - 6}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="#595959"
          >
            {chartMode === "percentile_vs_volume"
              ? t("features.cases.percentileAxis", "Phân vị ước lượng (Percentiles 1% → 99%)")
              : t("features.cases.volumeAxis", "Thể tích khối u (Volume cm³)")}
          </text>
          <text
            x={16}
            y={margin.top + chartHeight / 2}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="#595959"
            transform={`rotate(-90, 16, ${margin.top + chartHeight / 2})`}
          >
            {chartMode === "percentile_vs_volume"
              ? t("features.cases.volumeAxis", "Thể tích (Volume cm³)")
              : t("features.cases.probAxis", "Xác suất tích lũy (CDF %)")}
          </text>

          {/* Shaded 90% Confidence Area (P05 - P95) */}
          {regionPaths.map(
            (rp) =>
              rp.areaD && (
                <path
                  key={`area-${rp.region}`}
                  d={rp.areaD}
                  fill={`url(#grad-${rp.region}-${filterId})`}
                />
              )
          )}

          {/* CDF Curve Lines */}
          {regionPaths.map((rp) => (
            <path
              key={`line-${rp.region}`}
              d={rp.lineD}
              fill="none"
              stroke={rp.config.color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Median Marker (P50) */}
          {regionPaths.map((rp) => (
            <g key={`median-${rp.region}`}>
              <circle
                cx={rp.p50Point.x}
                cy={rp.p50Point.y}
                r="4.5"
                fill={rp.config.color}
                stroke="#fff"
                strokeWidth="2"
              />
              <text
                x={rp.p50Point.x}
                y={rp.p50Point.y - 8}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={rp.config.color}
              >
                P50: {rp.metric.median} cm³
              </text>
            </g>
          ))}

          {/* Hover Crosshair & Multi-Region Indicator Dots */}
          {hoverInfo && (
            <g>
              {/* Vertical guideline */}
              <line
                x1={hoverInfo.x}
                y1={margin.top}
                x2={hoverInfo.x}
                y2={margin.top + chartHeight}
                stroke="#404040"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              {/* Distinct colored hover dot for every displayed region */}
              {hoverInfo.regionValues.map((rv) => (
                <circle
                  key={`hover-dot-${rv.region}`}
                  cx={rv.x}
                  cy={rv.y}
                  r="5"
                  fill={REGION_CONFIG[rv.region].color}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              ))}
            </g>
          )}
        </svg>

        {/* Floating Multi-Region Tooltip Box */}
        {hoverInfo && (
          <div
            className={styles.tooltip}
            style={{
              left: `${(hoverInfo.x / svgWidth) * 100}%`,
              top: margin.top + 8,
              transform: hoverInfo.x > svgWidth * 0.62 ? "translate(-105%, 0%)" : "translate(8%, 0%)",
            }}
          >
            <div className={styles.tooltipHeader}>
              <span>
                {t("features.cases.percentile", "Phân vị")}: <strong>P{hoverInfo.percentile}</strong>
              </span>
              {hoverInfo.percentile === 5 && (
                <span style={{ color: "#81c784", fontSize: "0.72rem" }}>✓ P05 Safe Margin</span>
              )}
              {hoverInfo.percentile === 95 && (
                <span style={{ color: "#ffb74d", fontSize: "0.72rem" }}>⚠️ P95 Infiltration</span>
              )}
            </div>

            <div className={styles.tooltipList}>
              {hoverInfo.regionValues.map((rv) => {
                const cfg = REGION_CONFIG[rv.region];
                const metric = volumesData[rv.region];
                return (
                  <div key={rv.region} className={styles.tooltipRow}>
                    <div className={styles.tooltipRegionName}>
                      <span className={styles.tooltipRegionDot} style={{ backgroundColor: cfg.color }} />
                      <span>{cfg.name}</span>
                    </div>
                    <div className={styles.tooltipValues}>
                      <strong>{rv.volume.toFixed(2)} cm³</strong>
                      {metric && (
                        <span style={{ fontSize: "0.7rem", color: "#b0bec5", marginLeft: 4 }}>
                          (Med: {metric.median})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Legend & Summary Cards */}
      <div className={styles.legendGrid}>
        {displayedRegions.map((reg) => {
          const cfg = REGION_CONFIG[reg];
          const m = volumesData[reg]!;
          const p05Val = m.volumes_cm3[m.percentiles.findIndex((p) => p >= 5)] ?? m.ci_95[0];
          const p95Val = m.volumes_cm3[m.percentiles.findIndex((p) => p >= 95)] ?? m.ci_95[1];

          return (
            <div
              key={reg}
              className={styles.summaryCard}
              style={{
                backgroundColor: cfg.bgColor,
                border: `1px solid ${cfg.borderColor}`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ color: cfg.color, fontSize: "0.9rem" }}>{cfg.name}</strong>
                <Badge tone="info">P50: {m.median} cm³</Badge>
              </div>
              <div style={{ fontSize: "0.78rem", color: "#424242", display: "flex", justifyContent: "space-between" }}>
                <span>
                  P05: <strong>{p05Val.toFixed(2)} cm³</strong>
                </span>
                <span>
                  P95: <strong>{p95Val.toFixed(2)} cm³</strong>
                </span>
                <span>
                  95% CI: <strong>[{m.ci_95[0]} - {m.ci_95[1]}]</strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
