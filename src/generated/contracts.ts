// Generated-contract mirror. scripts/check-contract.mjs verifies these constants
// against the Rust-exported contract manifest; do not edit independently.
export const SCHEMA_VERSION = 1 as const;
export const CURVE_POINTS = 12 as const;
export const MAX_INPUT_BYTES = 262144 as const;

export interface CurvePoint {
  minute: number;
  baseline_mm: number;
  observed_mm: number;
}

export interface PreparedAnalysis {
  schema_version: number;
  title: string;
  session_id: string;
  reference_id: string;
  flour: string;
  model_inputs: number[];
  curve: CurvePoint[];
  alignment_confidence: number;
  temporal_distance: number;
  conformal_radius_mm: number;
  support_reasons: string[];
  source_hash: string;
}

export interface AnalysisPoint extends CurvePoint {
  predicted_mm: number;
  lower_mm: number;
  upper_mm: number;
  residual_mm: number;
}

export interface Analysis {
  schema_version: number;
  title: string;
  session_id: string;
  reference_id: string;
  flour: string;
  status: 'SUPPORTED' | 'ABSTAINED';
  summary: string;
  alignment_confidence: number;
  temporal_distance: number;
  conformal_radius_mm: number;
  points: AnalysisPoint[];
  assumptions: string[];
  support_reasons: string[];
  source_hash: string;
  receipt_hash: string;
}
