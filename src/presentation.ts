import type { Analysis, AnalysisPoint } from './generated/contracts';

export function loafGeometry(point: AnalysisPoint): { height: number; bubbles: number; ghostHeight: number } {
  const height = Math.max(18, Math.min(96, 22 + point.observed_mm * 0.82));
  const ghostHeight = Math.max(18, Math.min(96, 22 + point.baseline_mm * 0.82));
  const bubbles = Math.max(3, Math.min(14, Math.round(point.predicted_mm / 7)));
  return { height, ghostHeight, bubbles };
}

export function statusTone(analysis: Analysis): string {
  return analysis.status === 'SUPPORTED' ? 'Within calibrated support' : 'Observation only — model abstained';
}

export function pointLabel(point: AnalysisPoint): string {
  return `${Math.round(point.minute)} min · observed ${point.observed_mm.toFixed(1)} mm · reference ${point.baseline_mm.toFixed(1)} mm`;
}

export function requireChartHost(host: HTMLDivElement | null): HTMLDivElement {
  if (!host) throw new Error('Carbon Charts host is unavailable; the prior accepted view is preserved.');
  return host;
}
