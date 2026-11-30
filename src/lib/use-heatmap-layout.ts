/**
 * Derived layout + accessible table rows for the calendar heatmap. Kept in a
 * hook so HeatmapCanvas only draws and renders; `cells` is already memoized by
 * useClimateViewModel, so it is used as a stable dependency rather than being
 * wrapped again.
 */
import { useMemo } from 'react';
import type { HeatmapCell } from './climate';
import { heatmapFirstWeekday, heatmapSize } from './climate-draw';

export interface HeatmapRow {
  date: string;
  text: string;
}

export interface HeatmapLayout {
  firstWeekday: number;
  width: number;
  height: number;
  rows: readonly HeatmapRow[];
}

/** Screen-reader/table text for one day — also used by the canvas tooltip. */
export function cellText(cell: HeatmapCell): string {
  if (cell.temp === null) return `${cell.date}: no data`;
  if (cell.mean === null) return `${cell.date}: ${cell.temp.toFixed(1)}°C`;
  const delta = cell.temp - cell.mean;
  const direction = delta > 0 ? 'above' : 'below';
  if (cell.hottestOnRecord) {
    return `${cell.date}: was ${cell.temp.toFixed(1)}° — hottest day on record for this date (historical average ${cell.mean.toFixed(1)}°)`;
  }
  return `${cell.date}: was ${cell.temp.toFixed(1)}° which is ${Math.abs(delta).toFixed(1)}° ${direction} the historical average of ${cell.mean.toFixed(1)}°`;
}

export function useHeatmapLayout(
  cells: HeatmapCell[],
  year: number,
): HeatmapLayout {
  const layout = useMemo(
    () => ({
      firstWeekday: heatmapFirstWeekday(year),
      ...heatmapSize(cells, year),
    }),
    [cells, year],
  );
  const rows = useMemo(
    () =>
      cells.map((cell) => ({
        date: cell.date,
        text: cellText(cell),
      })),
    [cells],
  );
  return { ...layout, rows };
}
