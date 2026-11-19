const crypto = require('crypto');

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const GENESIS = '0'.repeat(64);

/** Canonical JSON (sorted keys) so the same content always hashes the same. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

/**
 * Tamper-evident e-signature: every signature hashes the document content it covers plus the
 * previous signature on the same visit, so altering a signed sheet or removing/reordering an earlier
 * signature breaks the chain. This is an electronic record signed after password re-authentication;
 * it is not a PKI / Digital Signature Certificate (DSC).
 */
function signatureHash({ prevHash, visitNo, stepKey, role, employeeId, signedAt, payloadHash }) {
  return sha256([prevHash || GENESIS, visitNo, stepKey, role, employeeId, signedAt, payloadHash].join('|'));
}

const payloadHash = (payload) => sha256(canonical(payload));

module.exports = { sha256, canonical, signatureHash, payloadHash, GENESIS };
