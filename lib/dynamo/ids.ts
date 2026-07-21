/**
 * Generates cuid-style identifiers for DynamoDB items.
 * Format: c<timestamp><counter><fingerprint>
 * Suitable for primary keys; collision-resistant for the demo scale.
 */

let counter = 0;
function getCount(): string {
  counter = (counter + 1) % 0xffffffffff;
  return counter.toString(36).padStart(4, "0");
}

function getFingerprint(): string {
  return Math.random().toString(36).slice(2, 8).padStart(4, "0");
}

export function newId(): string {
  const timestamp = Date.now().toString(36).padStart(8, "0");
  return `c${timestamp}${getCount()}${getFingerprint()}`;
}
