import { log } from "../log-collector";
import { reportDomainEvent } from "./usage-reporter";
import { toDomainEventReport } from "@hms/domain-events";

export function emitDomainEvent(event) {
  try {
    const level = event.kind === "mod.error" ? "error" : event.kind === "mapping.unresolved" ? "warn" : "info";
    log(level, "domain-event", { ...event });
    const report = toDomainEventReport(event);
    if (report) reportDomainEvent(report);
  } catch {}
}

export function domainEvent(fields) {
  return { ...fields, at: Date.now() };
}
