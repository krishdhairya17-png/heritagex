/**
 * Single source of truth for section permissions and feature flags.
 * Defines which roles can access Operations and Workshop sections.
 */

// Feature flag: locked because Operations is under progress
const isOperationsEnabled = () => process.env.OPERATIONS_ENABLED === 'true';
const isShedEnabled = () => process.env.SHED_ENABLED !== 'false';

// Default access:
// Master, DME, AME, IC/TDH, DIRECTOR see both sections.
// All SSEs, PCO, RPF see Workshop only.
const BOTH_SECTIONS = ['operations', 'workshop'];
const WORKSHOP_ONLY = ['workshop'];

const ROLE_SECTIONS = {
  MASTER: BOTH_SECTIONS,
  ADMIN: BOTH_SECTIONS,
  DME: BOTH_SECTIONS,
  AME: BOTH_SECTIONS,
  IC_TDH: BOTH_SECTIONS,
  DIRECTOR: BOTH_SECTIONS,
  // All SSE roles
  SSE: WORKSHOP_ONLY,
  SSE_CW_SHED: WORKSHOP_ONLY,
  SSE_CW_WS: WORKSHOP_ONLY,
  SSE_CARRIAGE: WORKSHOP_ONLY,
  SSE_MACHINE: WORKSHOP_ONLY,
  SSE_CARPENTER: WORKSHOP_ONLY,
  SSE_WELDING: WORKSHOP_ONLY,
  PCO: WORKSHOP_ONLY,
  RPF: WORKSHOP_ONLY,
  JE: WORKSHOP_ONLY,
  INSPECTOR: WORKSHOP_ONLY,
};

function getAllowedSections(role) {
  if (!role) return WORKSHOP_ONLY;
  const sections = ROLE_SECTIONS[role] || (role.startsWith('SSE') ? WORKSHOP_ONLY : WORKSHOP_ONLY);
  return sections;
}

function isSectionAllowed(role, section) {
  if (!section) return false;
  if (section === 'operations' && !isOperationsEnabled()) {
    return false; // locked for everyone if operations feature flag is disabled
  }
  const allowed = getAllowedSections(role);
  return allowed.includes(section);
}

/**
 * Roles allowed to hold a signature:
 * SSE (all shops), SSE/PCO, IC/TDH and Director/DHR.
 */
function canRoleHoldSignature(role) {
  if (!role) return false;
  if (role === 'IC_TDH' || role === 'DIRECTOR' || role === 'PCO') return true;
  if (role === 'SSE' || role.startsWith('SSE_')) return true;
  return false;
}

module.exports = {
  isOperationsEnabled,
  isShedEnabled,
  getAllowedSections,
  isSectionAllowed,
  canRoleHoldSignature,
  ROLE_SECTIONS,
};

