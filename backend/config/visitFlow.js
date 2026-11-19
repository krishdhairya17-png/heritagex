/**
 * Incoming / outgoing register for a MOH or POH visit (manual: Incoming & Outgoing Coach Register,
 * Annexure 3 s3011 INCOMING and s3012 OUTGOING check sheets, each signed by SSE/C&W/WS/TDH,
 * SSE/PCO/WS/TDH and SSE/WS/TDH). RPF signs the gate entry and gate exit.
 * Steps are strictly sequential.
 */
const FLOW = [
  { key: 'in_gate',   phase: 'incoming', role: 'RPF',       status: 'AWAITING_GATE_IN',        label: 'Gate-in verification',                 by: 'RPF' },
  { key: 'in_pco',    phase: 'incoming', role: 'PCO',       status: 'AWAITING_PCO_IN',         label: 'Incoming register entry',              by: 'SSE/PCO/WS/TDH' },
  { key: 'in_sheet',  phase: 'incoming', role: 'SSE_CW_WS', status: 'AWAITING_INCOMING_SHEET', label: 'Incoming check sheet (s3011)',         by: 'SSE/C&W/WS/TDH', sheet: 'incoming' },
  { key: 'in_ic',     phase: 'incoming', role: 'IC_TDH',    status: 'AWAITING_IC_ACCEPT',      label: 'Incoming accepted into workshop',      by: 'SSE/WS/TDH (IC/TDH)' },
  { key: 'out_sheet', phase: 'outgoing', role: 'SSE_CW_WS', status: 'IN_WORKSHOP',             label: 'Outgoing check sheet (s3012)',         by: 'SSE/C&W/WS/TDH', sheet: 'outgoing' },
  { key: 'out_pco',   phase: 'outgoing', role: 'PCO',       status: 'AWAITING_PCO_OUT',        label: 'Outgoing register entry',              by: 'SSE/PCO/WS/TDH' },
  { key: 'out_ic',    phase: 'outgoing', role: 'IC_TDH',    status: 'AWAITING_IC_RELEASE',     label: 'Release approved',                     by: 'SSE/WS/TDH (IC/TDH)' },
  { key: 'out_gate',  phase: 'outgoing', role: 'RPF',       status: 'AWAITING_GATE_OUT',       label: 'Gate-out verification',                by: 'RPF' },
];
const byKey = Object.fromEntries(FLOW.map((s) => [s.key, s]));

/** The first step that has not been signed yet (or null when the visit is complete). */
function nextStep(signedKeys) {
  const done = new Set(signedKeys);
  return FLOW.find((s) => !done.has(s.key)) || null;
}

module.exports = { FLOW, byKey, nextStep, COMPLETED: 'COMPLETED' };
