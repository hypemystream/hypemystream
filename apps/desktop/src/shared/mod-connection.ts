const MOD_CONNECTION_FAILURE_CODES = ["MOD_UNREACHABLE", "MOD_NON_JSON"];

export function isModConnectionFailure(code) {
  return MOD_CONNECTION_FAILURE_CODES.includes(code ?? "");
}
