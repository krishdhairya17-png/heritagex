/** The ten-step MOH / POH shop workflow used by the Carriage & Wagon Shop / TDH (labels only; the UI adds icons/descriptions). */
const WORKFLOW_STEPS = [
  'Prepare for inspection', 'PCO inspection', 'Estimation of materials', 'Shop allocation and work order',
  'Dismantling and sub-component removal', 'Shop work', 'Assembly and fitting', 'Final examination and testing',
  'Painting and finishing', 'Fitness certification and dispatch',
];
const freshSteps = () => WORKFLOW_STEPS.map((label, i) => ({ id: i + 1, label, status: 'Pending', remarks: '' }));
module.exports = { WORKFLOW_STEPS, freshSteps };
