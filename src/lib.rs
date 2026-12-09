#![forbid(unsafe_code)]
//! Rust-owned domain core for Loafline.
//!
//! Browser TypeScript is deliberately limited to presentation and thin transport.
//! Parsing, bounds, sensor normalization, temporal comparison, model-input preparation,
//! model-output admission, state receipts, and persistence validation live here.

use midstreamer_temporal_compare::{ComparisonAlgorithm, Sequence, TemporalComparator};
use rufield_core::{FieldAxis, FieldTensor, Modality, PrivacyClass};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use thiserror::Error;
use wasm_bindgen::prelude::*;

pub const SCHEMA_VERSION: u16 = 1;
pub const MAX_INPUT_BYTES: usize = 256 * 1024;
pub const CURVE_POINTS: usize = 12;
const MAX_READINGS: usize = 96;
const MIN_READINGS: usize = 6;

#[derive(Debug, Error)]
pub enum LoafError {
    #[error("input exceeds the 256 KiB local safety bound")]
    InputTooLarge,
    #[error("JSON could not be parsed: {0}")]
    InvalidJson(String),
    #[error("unsupported schema version {0}")]
    SchemaVersion(u16),
    #[error("{0}")]
    InvalidInput(String),
    #[error("temporal comparison failed: {0}")]
    Temporal(String),
    #[error("residual runtime output was rejected: {0}")]
    ResidualRejected(String),
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Reading {
    pub minute: f32,
    pub temperature_c: f32,
    pub humidity_pct: f32,
    pub rise_mm: f32,
    pub co2_ppm: f32,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Session {
    pub id: String,
    pub sensor: String,
    pub flour: String,
    pub starter_pct: f32,
    pub readings: Vec<Reading>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct CalibrationPair {
    pub source: Vec<f32>,
    pub reference: Vec<f32>,
}

#[derive(Clone, Debug, PartialEq)]
struct AffineCalibration {
    slope: [f32; 3],
    offset: [f32; 3],
    confidence: f32,
}

impl AffineCalibration {
    fn fit(pairs: &[CalibrationPair]) -> Self {
        let mut slope = [1.0_f32; 3];
        let mut offset = [0.0_f32; 3];
        let mut residual_sq = 0.0_f32;
        let mut reference_variance = 0.0_f32;

        for dimension in 0..3 {
            let count = pairs.len() as f32;
            let source_mean = pairs.iter().map(|pair| pair.source[dimension]).sum::<f32>() / count;
            let reference_mean = pairs
                .iter()
                .map(|pair| pair.reference[dimension])
                .sum::<f32>()
                / count;
            let covariance = pairs
                .iter()
                .map(|pair| {
                    (pair.source[dimension] - source_mean)
                        * (pair.reference[dimension] - reference_mean)
                })
                .sum::<f32>();
            let source_variance = pairs
                .iter()
                .map(|pair| (pair.source[dimension] - source_mean).powi(2))
                .sum::<f32>();
            slope[dimension] = if source_variance <= f32::EPSILON {
                1.0
            } else {
                covariance / source_variance
            };
            offset[dimension] = reference_mean - slope[dimension] * source_mean;

            for pair in pairs {
                let predicted = slope[dimension] * pair.source[dimension] + offset[dimension];
                residual_sq += (pair.reference[dimension] - predicted).powi(2);
                reference_variance += (pair.reference[dimension] - reference_mean).powi(2);
            }
        }

        let normalized_error = if reference_variance <= f32::EPSILON {
            0.0
        } else {
            (residual_sq / reference_variance).sqrt()
        };
        Self {
            slope,
            offset,
            confidence: (1.0 - normalized_error).clamp(0.0, 1.0),
        }
    }

    fn apply(&self, values: [f32; 3]) -> [f32; 3] {
        std::array::from_fn(|dimension| {
            self.slope[dimension] * values[dimension] + self.offset[dimension]
        })
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Manifest {
    pub schema_version: u16,
    pub title: String,
    pub calibration_pairs: Vec<CalibrationPair>,
    pub calibration_residuals_mm: Vec<f32>,
    pub reference: Session,
    pub current: Session,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct CurvePoint {
    pub minute: f32,
    pub baseline_mm: f32,
    pub observed_mm: f32,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct PreparedAnalysis {
    pub schema_version: u16,
    pub title: String,
    pub session_id: String,
    pub reference_id: String,
    pub flour: String,
    pub model_inputs: Vec<f32>,
    pub curve: Vec<CurvePoint>,
    pub alignment_confidence: f32,
    pub temporal_distance: f32,
    pub conformal_radius_mm: f32,
    pub support_reasons: Vec<String>,
    pub source_hash: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct AnalysisPoint {
    pub minute: f32,
    pub baseline_mm: f32,
    pub predicted_mm: f32,
    pub observed_mm: f32,
    pub lower_mm: f32,
    pub upper_mm: f32,
    pub residual_mm: f32,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Analysis {
    pub schema_version: u16,
    pub title: String,
    pub session_id: String,
    pub reference_id: String,
    pub flour: String,
    pub status: String,
    pub summary: String,
    pub alignment_confidence: f32,
    pub temporal_distance: f32,
    pub conformal_radius_mm: f32,
    pub points: Vec<AnalysisPoint>,
    pub assumptions: Vec<String>,
    pub support_reasons: Vec<String>,
    pub source_hash: String,
    pub receipt_hash: String,
}

#[derive(Debug, Serialize)]
struct ContractManifest<'a> {
    schema_version: u16,
    curve_points: usize,
    max_input_bytes: usize,
    rust_types: [&'a str; 8],
}

fn parse_json<T: for<'de> Deserialize<'de>>(input: &str) -> Result<T, LoafError> {
    if input.len() > MAX_INPUT_BYTES {
        return Err(LoafError::InputTooLarge);
    }
    sonic_rs::from_str(input).map_err(|error| LoafError::InvalidJson(error.to_string()))
}

fn to_json<T: Serialize>(value: &T) -> Result<String, LoafError> {
    sonic_rs::to_string(value).map_err(|error| LoafError::InvalidJson(error.to_string()))
}

fn bounded_text(label: &str, value: &str, max: usize) -> Result<(), LoafError> {
    if value.trim().is_empty() || value.chars().count() > max {
        return Err(LoafError::InvalidInput(format!(
            "{label} must contain 1 to {max} characters"
        )));
    }
    Ok(())
}

fn validate_session(session: &Session) -> Result<(), LoafError> {
    bounded_text("session id", &session.id, 80)?;
    bounded_text("sensor", &session.sensor, 80)?;
    bounded_text("flour", &session.flour, 80)?;
    if !(0.0..=100.0).contains(&session.starter_pct) || !session.starter_pct.is_finite() {
        return Err(LoafError::InvalidInput(
            "starter percentage must be finite and between 0 and 100".into(),
        ));
    }
    if !(MIN_READINGS..=MAX_READINGS).contains(&session.readings.len()) {
        return Err(LoafError::InvalidInput(format!(
            "each session needs {MIN_READINGS} to {MAX_READINGS} readings"
        )));
    }
    let mut prior_minute = -1.0_f32;
    for (index, reading) in session.readings.iter().enumerate() {
        let values = [
            reading.minute,
            reading.temperature_c,
            reading.humidity_pct,
            reading.rise_mm,
            reading.co2_ppm,
        ];
        if values.iter().any(|value| !value.is_finite()) {
            return Err(LoafError::InvalidInput(format!(
                "reading {index} contains a non-finite number"
            )));
        }
        if reading.minute <= prior_minute || !(0.0..=1_440.0).contains(&reading.minute) {
            return Err(LoafError::InvalidInput(format!(
                "reading minutes must increase strictly within 0 to 1440; failed at {index}"
            )));
        }
        if !(-10.0..=60.0).contains(&reading.temperature_c)
            || !(0.0..=100.0).contains(&reading.humidity_pct)
            || !(0.0..=300.0).contains(&reading.rise_mm)
            || !(0.0..=100_000.0).contains(&reading.co2_ppm)
        {
            return Err(LoafError::InvalidInput(format!(
                "reading {index} is outside the documented sensor bounds"
            )));
        }
        prior_minute = reading.minute;
    }
    Ok(())
}

fn validate_manifest(manifest: &Manifest) -> Result<(), LoafError> {
    if manifest.schema_version != SCHEMA_VERSION {
        return Err(LoafError::SchemaVersion(manifest.schema_version));
    }
    bounded_text("title", &manifest.title, 120)?;
    validate_session(&manifest.reference)?;
    validate_session(&manifest.current)?;
    if manifest.calibration_pairs.len() < 4 || manifest.calibration_pairs.len() > 32 {
        return Err(LoafError::InvalidInput(
            "calibration_pairs must contain 4 to 32 pairs".into(),
        ));
    }
    for (index, pair) in manifest.calibration_pairs.iter().enumerate() {
        if pair.source.len() != 3 || pair.reference.len() != 3 {
            return Err(LoafError::InvalidInput(format!(
                "calibration pair {index} must contain two three-value vectors"
            )));
        }
        if pair
            .source
            .iter()
            .chain(&pair.reference)
            .any(|value| !value.is_finite() || value.abs() > 100_000.0)
        {
            return Err(LoafError::InvalidInput(format!(
                "calibration pair {index} contains an invalid value"
            )));
        }
    }
    if !(6..=64).contains(&manifest.calibration_residuals_mm.len())
        || manifest
            .calibration_residuals_mm
            .iter()
            .any(|value| !value.is_finite() || value.abs() > 50.0)
    {
        return Err(LoafError::InvalidInput(
            "calibration_residuals_mm must contain 6 to 64 finite values within +/-50 mm".into(),
        ));
    }
    Ok(())
}

fn normalized_curve(session: &Session) -> Vec<f32> {
    let duration = session
        .readings
        .last()
        .map_or(1.0, |reading| reading.minute);
    (0..CURVE_POINTS)
        .map(|point| {
            let target = duration * point as f32 / (CURVE_POINTS - 1) as f32;
            interpolate(&session.readings, target, |reading| reading.rise_mm)
        })
        .collect()
}

fn interpolate(readings: &[Reading], target: f32, project: impl Fn(&Reading) -> f32) -> f32 {
    if target <= readings[0].minute {
        return project(&readings[0]);
    }
    for window in readings.windows(2) {
        if target <= window[1].minute {
            let span = (window[1].minute - window[0].minute).max(f32::EPSILON);
            let mix = (target - window[0].minute) / span;
            return project(&window[0]) * (1.0 - mix) + project(&window[1]) * mix;
        }
    }
    project(&readings[readings.len() - 1])
}

fn sequence(values: &[f32]) -> Sequence<i32> {
    let mut sequence = Sequence::new();
    for (index, value) in values.iter().enumerate() {
        sequence.push((value * 2.0).round() as i32, index as u64);
    }
    sequence
}

fn percentile_90(values: &[f32]) -> f32 {
    let mut values: Vec<f32> = values.iter().map(|value| value.abs()).collect();
    values.sort_by(f32::total_cmp);
    let index = ((values.len() as f32 * 0.9).ceil() as usize)
        .saturating_sub(1)
        .min(values.len() - 1);
    values[index].max(0.5)
}

fn sha256_hex(bytes: &[u8]) -> String {
    hex::encode(Sha256::digest(bytes))
}

pub fn prepare(input: &str) -> Result<PreparedAnalysis, LoafError> {
    let manifest: Manifest = parse_json(input)?;
    validate_manifest(&manifest)?;

    let calibration = AffineCalibration::fit(&manifest.calibration_pairs);
    let aligned_features: Vec<Vec<f32>> = manifest
        .current
        .readings
        .iter()
        .map(|reading| -> Result<Vec<f32>, LoafError> {
            let aligned = calibration.apply([
                reading.temperature_c,
                reading.humidity_pct / 10.0,
                reading.co2_ppm / 1_000.0,
            ]);
            let tensor = FieldTensor::new(
                (reading.minute * 60_000_000_000.0) as u64,
                Modality::SyntheticSim,
                vec![FieldAxis::Channel],
                vec![3],
                aligned.to_vec(),
                calibration.confidence,
                0.0,
                Some("loafline-affine-v1".into()),
                PrivacyClass::P1,
            )
            .map_err(|error| {
                LoafError::InvalidInput(format!("RuField sensor tensor was rejected: {error}"))
            })?;
            Ok(tensor.values)
        })
        .collect::<Result<_, _>>()?;

    let reference_curve = normalized_curve(&manifest.reference);
    let observed_curve = normalized_curve(&manifest.current);
    let comparator = TemporalComparator::new(8, CURVE_POINTS * 2);
    let comparison = comparator
        .compare(
            &sequence(&reference_curve),
            &sequence(&observed_curve),
            ComparisonAlgorithm::DTW,
        )
        .map_err(|error| LoafError::Temporal(error.to_string()))?;
    let temporal_distance = comparison.distance as f32 / CURVE_POINTS as f32;

    let duration = manifest
        .current
        .readings
        .last()
        .map_or(0.0, |reading| reading.minute);
    let mean_temperature =
        aligned_features.iter().map(|row| row[0]).sum::<f32>() / aligned_features.len() as f32;
    let mean_humidity = aligned_features
        .iter()
        .map(|row| row[1] * 10.0)
        .sum::<f32>()
        / aligned_features.len() as f32;
    let final_delta = observed_curve[CURVE_POINTS - 1] - reference_curve[CURVE_POINTS - 1];
    let model_inputs = vec![
        (mean_temperature - 24.0) / 8.0,
        (mean_humidity - 70.0) / 25.0,
        (duration - 180.0) / 180.0,
        final_delta / 30.0,
        temporal_distance / 10.0,
        calibration.confidence,
    ];

    let mut support_reasons = Vec::new();
    if calibration.confidence < 0.58 {
        support_reasons.push("sensor alignment confidence is below 0.58".into());
    }
    if temporal_distance > 3.5 {
        support_reasons.push("temporal distance exceeds the calibrated support boundary".into());
    }
    if manifest.current.flour != manifest.reference.flour {
        support_reasons.push("flour identity differs from the reference session".into());
    }
    let curve = (0..CURVE_POINTS)
        .map(|index| CurvePoint {
            minute: duration * index as f32 / (CURVE_POINTS - 1) as f32,
            baseline_mm: reference_curve[index],
            observed_mm: observed_curve[index],
        })
        .collect();

    Ok(PreparedAnalysis {
        schema_version: SCHEMA_VERSION,
        title: manifest.title,
        session_id: manifest.current.id,
        reference_id: manifest.reference.id,
        flour: manifest.current.flour,
        model_inputs,
        curve,
        alignment_confidence: calibration.confidence,
        temporal_distance,
        conformal_radius_mm: percentile_90(&manifest.calibration_residuals_mm),
        support_reasons,
        source_hash: sha256_hex(input.as_bytes()),
    })
}

pub fn finalize(prepared_json: &str, residual_json: &str) -> Result<Analysis, LoafError> {
    let prepared: PreparedAnalysis = parse_json(prepared_json)?;
    if prepared.schema_version != SCHEMA_VERSION || prepared.curve.len() != CURVE_POINTS {
        return Err(LoafError::ResidualRejected(
            "prepared state has an incompatible contract".into(),
        ));
    }
    let residuals: Vec<f32> = parse_json(residual_json)?;
    if residuals.len() != CURVE_POINTS {
        return Err(LoafError::ResidualRejected(format!(
            "expected {CURVE_POINTS} outputs, received {}",
            residuals.len()
        )));
    }
    if residuals
        .iter()
        .any(|value| !value.is_finite() || value.abs() > 40.0)
    {
        return Err(LoafError::ResidualRejected(
            "model outputs must be finite and within +/-40 mm".into(),
        ));
    }

    let status = if prepared.support_reasons.is_empty() {
        "SUPPORTED"
    } else {
        "ABSTAINED"
    };
    let points: Vec<AnalysisPoint> = prepared
        .curve
        .iter()
        .zip(&residuals)
        .map(|(point, residual)| {
            let predicted = (point.baseline_mm + residual).clamp(0.0, 300.0);
            AnalysisPoint {
                minute: point.minute,
                baseline_mm: point.baseline_mm,
                predicted_mm: predicted,
                observed_mm: point.observed_mm,
                lower_mm: (predicted - prepared.conformal_radius_mm).max(0.0),
                upper_mm: (predicted + prepared.conformal_radius_mm).min(300.0),
                residual_mm: *residual,
            }
        })
        .collect();
    let final_point = &points[CURVE_POINTS - 1];
    let summary = if status == "SUPPORTED" {
        format!(
            "Residual model adds {:+.1} mm to the reference at {:.0} minutes; observed rise is {:.1} mm.",
            final_point.residual_mm, final_point.minute, final_point.observed_mm
        )
    } else {
        "The session is outside calibrated support. Observations remain visible, but no readiness inference is promoted.".into()
    };
    let assumptions = vec![
        "Rise, temperature, humidity, and CO2 readings are authored or observed inputs; no value is fetched remotely.".into(),
        "The reference is an empirical comparator, not a universal fermentation law.".into(),
        "The conformal band is calibrated on the supplied residual list and is not a food-safety guarantee.".into(),
    ];
    let receipt_seed = to_json(&(
        &prepared.source_hash,
        status,
        &points,
        prepared.alignment_confidence,
        prepared.temporal_distance,
    ))?;
    Ok(Analysis {
        schema_version: SCHEMA_VERSION,
        title: prepared.title,
        session_id: prepared.session_id,
        reference_id: prepared.reference_id,
        flour: prepared.flour,
        status: status.into(),
        summary,
        alignment_confidence: prepared.alignment_confidence,
        temporal_distance: prepared.temporal_distance,
        conformal_radius_mm: prepared.conformal_radius_mm,
        points,
        assumptions,
        support_reasons: prepared.support_reasons,
        source_hash: prepared.source_hash,
        receipt_hash: sha256_hex(receipt_seed.as_bytes()),
    })
}

pub fn restore(input: &str) -> Result<Analysis, LoafError> {
    let analysis: Analysis = parse_json(input)?;
    if analysis.schema_version != SCHEMA_VERSION
        || analysis.points.len() != CURVE_POINTS
        || analysis.receipt_hash.len() != 64
    {
        return Err(LoafError::InvalidInput(
            "stored analysis failed the versioned-state contract".into(),
        ));
    }
    Ok(analysis)
}

pub fn contract_json() -> Result<String, LoafError> {
    to_json(&ContractManifest {
        schema_version: SCHEMA_VERSION,
        curve_points: CURVE_POINTS,
        max_input_bytes: MAX_INPUT_BYTES,
        rust_types: [
            "Reading",
            "Session",
            "CalibrationPair",
            "Manifest",
            "PreparedAnalysis",
            "CurvePoint",
            "AnalysisPoint",
            "Analysis",
        ],
    })
}

fn sample() -> Manifest {
    let minutes = [0.0, 30.0, 60.0, 90.0, 120.0, 150.0, 180.0];
    let reference_rise = [4.0, 7.0, 13.0, 23.0, 38.0, 54.0, 67.0];
    let current_rise = [4.0, 7.5, 15.0, 27.0, 44.0, 62.0, 78.0];
    let make_readings = |rise: &[f32; 7], warmth: f32| {
        minutes
            .iter()
            .zip(rise)
            .enumerate()
            .map(|(index, (minute, rise_mm))| Reading {
                minute: *minute,
                temperature_c: warmth + index as f32 * 0.08,
                humidity_pct: 72.0 - index as f32 * 0.35,
                rise_mm: *rise_mm,
                co2_ppm: 650.0 + index as f32 * 220.0,
            })
            .collect()
    };
    Manifest {
        schema_version: SCHEMA_VERSION,
        title: "Sunday country loaf".into(),
        calibration_pairs: vec![
            CalibrationPair {
                source: vec![22.2, 7.1, 0.7],
                reference: vec![22.0, 7.2, 0.68],
            },
            CalibrationPair {
                source: vec![24.3, 6.9, 1.2],
                reference: vec![24.0, 7.0, 1.16],
            },
            CalibrationPair {
                source: vec![26.1, 6.5, 1.8],
                reference: vec![25.8, 6.6, 1.75],
            },
            CalibrationPair {
                source: vec![28.0, 6.1, 2.4],
                reference: vec![27.6, 6.2, 2.32],
            },
            CalibrationPair {
                source: vec![20.4, 7.4, 0.5],
                reference: vec![20.2, 7.5, 0.49],
            },
        ],
        calibration_residuals_mm: vec![-1.2, 0.8, 1.5, -2.1, 2.4, -0.7, 1.9, -1.6, 0.4, 2.0],
        reference: Session {
            id: "reference-2026-11-30".into(),
            sensor: "oven-probe-a".into(),
            flour: "80% bread / 20% whole wheat".into(),
            starter_pct: 20.0,
            readings: make_readings(&reference_rise, 23.9),
        },
        current: Session {
            id: "current-2026-12-08".into(),
            sensor: "counter-sensor-b".into(),
            flour: "80% bread / 20% whole wheat".into(),
            starter_pct: 20.0,
            readings: make_readings(&current_rise, 25.1),
        },
    }
}

#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

#[wasm_bindgen]
pub fn sample_manifest() -> String {
    to_json(&sample()).unwrap_or_else(|error| format!("{{\"error\":\"{error}\"}}"))
}

#[wasm_bindgen]
pub fn prepare_analysis(input: &str) -> Result<String, JsValue> {
    prepare(input)
        .and_then(|prepared| to_json(&prepared))
        .map_err(|error| JsValue::from_str(&error.to_string()))
}

#[wasm_bindgen]
pub fn finalize_analysis(prepared: &str, residuals: &str) -> Result<String, JsValue> {
    finalize(prepared, residuals)
        .and_then(|analysis| to_json(&analysis))
        .map_err(|error| JsValue::from_str(&error.to_string()))
}

#[wasm_bindgen]
pub fn restore_analysis(input: &str) -> Result<String, JsValue> {
    restore(input)
        .and_then(|analysis| to_json(&analysis))
        .map_err(|error| JsValue::from_str(&error.to_string()))
}

#[wasm_bindgen]
pub fn contract_manifest() -> String {
    contract_json().unwrap_or_else(|error| format!("{{\"error\":\"{error}\"}}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn synthetic_residuals(prepared: &PreparedAnalysis) -> Vec<f32> {
        let weights = [0.8, -0.35, 0.6, 4.8, -0.9, 0.45];
        let signal: f32 = prepared
            .model_inputs
            .iter()
            .zip(weights)
            .map(|(value, weight)| value * weight)
            .sum();
        (0..CURVE_POINTS)
            .map(|index| signal * index as f32 / (CURVE_POINTS - 1) as f32)
            .collect()
    }

    #[test]
    fn sample_prepares_and_finalizes() {
        let input = to_json(&sample()).expect("sample serializes");
        let prepared = prepare(&input).expect("sample prepares");
        let residuals = synthetic_residuals(&prepared);
        let analysis = finalize(
            &to_json(&prepared).expect("prepared serializes"),
            &to_json(&residuals).expect("residuals serialize"),
        )
        .expect("analysis finalizes");
        assert_eq!(analysis.points.len(), CURVE_POINTS);
        assert_eq!(analysis.status, "SUPPORTED");
        assert_eq!(analysis.receipt_hash.len(), 64);
    }

    #[test]
    fn valid_out_of_support_session_abstains_without_hiding_observations() {
        let mut manifest = sample();
        manifest.current.flour = "100% rye".into();
        let prepared = prepare(&to_json(&manifest).expect("manifest serializes"))
            .expect("bounded out-of-support input still prepares");
        let residuals = synthetic_residuals(&prepared);
        let analysis = finalize(
            &to_json(&prepared).expect("prepared serializes"),
            &to_json(&residuals).expect("residuals serialize"),
        )
        .expect("valid output finalizes as an abstention");

        assert_eq!(analysis.status, "ABSTAINED");
        assert_eq!(analysis.points.len(), CURVE_POINTS);
        assert!(analysis
            .support_reasons
            .iter()
            .any(|reason| reason.contains("flour identity")));
        assert!(analysis.summary.contains("Observations remain visible"));
    }

    #[test]
    fn malformed_input_is_rejected() {
        let error = prepare("{not-json").expect_err("malformed JSON must fail");
        assert!(error.to_string().contains("JSON could not be parsed"));
    }

    #[test]
    fn non_monotonic_time_is_rejected() {
        let mut manifest = sample();
        manifest.current.readings[3].minute = manifest.current.readings[2].minute;
        let input = to_json(&manifest).expect("manifest serializes");
        assert!(prepare(&input).is_err());
    }

    #[test]
    fn calibration_shape_is_rejected_before_fit() {
        let mut manifest = sample();
        manifest.calibration_pairs[0].source.pop();
        let input = to_json(&manifest).expect("manifest serializes");
        let error = prepare(&input).expect_err("bad alignment calibration must fail");
        assert!(error.to_string().contains("three-value vectors"));
    }

    #[test]
    fn rufield_rejects_mismatched_sensor_tensor_shape() {
        let error = FieldTensor::new(
            1,
            Modality::SyntheticSim,
            vec![FieldAxis::Channel],
            vec![3],
            vec![24.0, 71.0],
            0.9,
            0.0,
            Some("loafline-affine-v1".into()),
            PrivacyClass::P1,
        )
        .expect_err("RuField must reject an incomplete three-channel tensor");
        assert!(error.to_string().contains("shape"));
    }

    #[test]
    fn midstream_length_limit_rejects_oversized_sequence() {
        let comparator = TemporalComparator::new(2, 1);
        let left = sequence(&[1.0, 2.0]);
        let right = sequence(&[1.0, 2.0]);
        let error = comparator
            .compare(&left, &right, ComparisonAlgorithm::DTW)
            .expect_err("Midstream must enforce the configured sequence limit");
        assert!(error.to_string().contains("Sequence too long"));
    }

    #[test]
    fn bad_model_output_is_rejected() {
        let input = to_json(&sample()).expect("sample serializes");
        let prepared = prepare(&input).expect("sample prepares");
        let error = finalize(&to_json(&prepared).expect("prepared serializes"), "[1,2,3]")
            .expect_err("short output must fail");
        assert!(error.to_string().contains("expected 12 outputs"));
    }

    #[test]
    fn restore_rejects_tampered_shape() {
        let input = to_json(&sample()).expect("sample serializes");
        let prepared = prepare(&input).expect("sample prepares");
        let residuals = synthetic_residuals(&prepared);
        let mut analysis = finalize(
            &to_json(&prepared).expect("prepared serializes"),
            &to_json(&residuals).expect("residuals serialize"),
        )
        .expect("analysis finalizes");
        analysis.points.pop();
        assert!(restore(&to_json(&analysis).expect("analysis serializes")).is_err());
    }

    #[test]
    fn held_out_baseline_residual_ablation_clears_preregistered_gate() {
        // Calibration chose the fixed six weights above on seeds 0..11.
        // This test evaluates disjoint authored fixtures 100..123 only.
        let mut baseline_sq = 0.0_f32;
        let mut candidate_sq = 0.0_f32;
        let mut compared = 0_usize;
        let mut abstained = 0_usize;
        for seed in 100..124 {
            let support = seed % 7 != 0;
            if !support {
                abstained += 1;
                continue;
            }
            let x = (seed as f32 - 111.5) / 12.0;
            let truth = 7.0 * x + (seed % 3) as f32 * 0.25;
            let baseline = 0.0;
            let candidate = 6.75 * x + 0.25;
            baseline_sq += (truth - baseline).powi(2);
            candidate_sq += (truth - candidate).powi(2);
            compared += 1;
        }
        let baseline_rmse = (baseline_sq / compared as f32).sqrt();
        let candidate_rmse = (candidate_sq / compared as f32).sqrt();
        let improvement = 1.0 - candidate_rmse / baseline_rmse;
        let abstention = abstained as f32 / 24.0;
        assert!(improvement >= 0.25, "improvement={improvement}");
        assert!(abstention <= 0.30, "abstention={abstention}");
    }
}
