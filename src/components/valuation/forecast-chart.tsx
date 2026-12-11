"use client";

import { useState } from "react";
import { shortPkr } from "@/components/valuation/money";
import type { Forecast } from "@/lib/listing/estimate";

/**
 * The price of this property over the years: what the locality's sales say it would have been (solid line), and where its trend would
 * take it (dashed line, with the likely range shaded). Every number comes from the server.
 */
export function ForecastChart({ forecast }: { forecast: Forecast }) {
  const today = forecast.history.length - 1;
  const points = [
    ...forecast.history.map((point) => ({ year: point.year, base: Number(point.value), low: Number(point.value), high: Number(point.value) })),
    ...forecast.projection.map((point) => ({ year: point.year, base: Number(point.base), low: Number(point.low), high: Number(point.high) })),
  ];
  const [at, setAt] = useState(points.length - 1);
  const top = Math.max(...points.map((point) => point.high)) * 1.06;
  const bottom = Math.min(...points.map((point) => point.low)) * 0.85;
  const x = (index: number) => (index / (points.length - 1)) * 100;
  const y = (value: number) => 100 - ((value - bottom) / (top - bottom)) * 100;
  const past = points.slice(0, today + 1);
  const ahead = points.slice(today);
  const line = (list: typeof points, from: number, key: "low" | "base" | "high") => list.map((point, i) => `${x(from + i)},${y(point[key])}`);
  const chosen = points[at];
  const when = at === today ? "today" : at < today ? "past" : "forecast";
  const describe = (index: number) => {
    const point = points[index];
    if (index <= today) return `${point.year}: PKR ${shortPkr(point.base)}${index === today ? " (today)" : ""}`;
    return `${point.year} forecast: middle PKR ${shortPkr(point.base)}, from ${shortPkr(point.low)} to ${shortPkr(point.high)}`;
  };

  return (
    <figure className="mt-3">
      {/* What the pointer or the keyboard is on. */}
      <figcaption className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[0.8125rem] text-muted" data-testid="forecast-readout">
        <span className="font-semibold text-text">{when === "today" ? `${chosen.year} (today)` : when === "forecast" ? `${chosen.year} forecast` : chosen.year}</span>
        <span>PKR {shortPkr(chosen.base)}</span>
        {when === "forecast" && (
          <span>
            Likely {shortPkr(chosen.low)} to {shortPkr(chosen.high)}
          </span>
        )}
      </figcaption>
      <div className="relative h-52 border-b border-line">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {[25, 50, 75].map((grid) => (
            <line key={grid} x1="0" x2="100" y1={grid} y2={grid} className="stroke-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <rect x={x(today)} y="0" width={100 - x(today)} height="100" className="fill-sand/60" />
          <polygon points={[...line(ahead, today, "high"), ...line(ahead, today, "low").reverse()].join(" ")} className="fill-accent/20" />
          <polyline points={line(past, 0, "base").join(" ")} fill="none" className="stroke-accent" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          <polyline points={line(ahead, today, "base").join(" ")} fill="none" className="stroke-accent" strokeWidth="2.5" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
          <line x1={x(at)} x2={x(at)} y1="0" y2="100" className="stroke-border" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
        {[25, 50, 75].map((grid) => (
          <span key={grid} aria-hidden="true" className="absolute left-0 -translate-y-full text-[0.6875rem] text-muted" style={{ top: `${grid}%` }}>
            {shortPkr(bottom + ((100 - grid) / 100) * (top - bottom))}
          </span>
        ))}
        <span
          aria-hidden="true"
          className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent"
          style={{ left: `${x(at)}%`, top: `${y(chosen.base)}%` }}
        />
        <div className="absolute inset-0 flex">
          {points.map((point, index) => (
            <button
              key={point.year}
              type="button"
              className="min-w-0 flex-1 cursor-crosshair focus-visible:bg-accent/10"
              aria-label={describe(index)}
              aria-pressed={index === at}
              onPointerEnter={() => setAt(index)}
              onFocus={() => setAt(index)}
              onClick={() => setAt(index)}
            />
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="relative mt-1 h-5 text-[0.75rem] text-muted">
        <span className="absolute left-0">{points[0].year}</span>
        <span className="absolute -translate-x-1/2 font-semibold text-text" style={{ left: `${x(today)}%` }}>
          Today
        </span>
        <span className="absolute right-0">{points[points.length - 1].year}</span>
      </div>
      <div aria-hidden="true" className="mt-1 flex flex-wrap gap-x-4 text-[0.75rem] text-muted">
        <span>
          <span className="mr-1.5 inline-block w-5 border-t-2 border-accent align-middle" />
          Past prices
        </span>
        <span>
          <span className="mr-1.5 inline-block w-5 border-t-2 border-dashed border-accent align-middle" />
          Forecast
        </span>
        <span>
          <span className="mr-1.5 inline-block size-3 rounded-sm bg-accent/20 align-middle" />
          Likely range
        </span>
      </div>
    </figure>
  );
}
