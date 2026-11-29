import { type EngineLogLevel, tryGetEngineHost } from "./host";

/**
 * Engine-side log sink. Routes to the active EngineHost's `log` (the desktop's log-collector); a no-op
 * when no host is registered so pure store discovery never throws just because it wanted to log.
 */
export function log(level: EngineLogLevel, message: string, meta?: Record<string, unknown>): void {
  tryGetEngineHost()?.log(level, message, meta);
}
