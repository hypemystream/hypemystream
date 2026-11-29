let pending = null;

export function setUpgradeReason(reason) {
  pending = reason;
}

export function peekUpgradeReason() {
  return pending;
}
