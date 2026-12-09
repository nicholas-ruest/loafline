import { describe, expect, it } from 'vitest';
import type { Analysis, AnalysisPoint } from './generated/contracts';
import { loafGeometry, pointLabel, requireChartHost, statusTone } from './presentation';

const point: AnalysisPoint = {
  minute: 90,
  baseline_mm: 23,
  predicted_mm: 28,
  observed_mm: 27,
  lower_mm: 25,
  upper_mm: 31,
  residual_mm: 5
};

describe('presentation helpers', () => {
  it('maps admitted domain points to bounded loaf geometry', () => {
    expect(loafGeometry(point)).toEqual({ height: 44.14, ghostHeight: 40.86, bubbles: 4 });
  });

  it('exposes an accessible point label', () => {
    expect(pointLabel(point)).toContain('90 min · observed 27.0 mm');
  });

  it('distinguishes supported from abstained analyses', () => {
    const analysis = { status: 'ABSTAINED' } as Analysis;
    expect(statusTone(analysis)).toContain('abstained');
  });

  it('rejects a missing IBM Carbon Charts host explicitly', () => {
    expect(() => requireChartHost(null)).toThrow('Carbon Charts host is unavailable');
  });
});
