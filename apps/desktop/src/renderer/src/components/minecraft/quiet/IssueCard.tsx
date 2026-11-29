import { useState } from "react";
import { useT } from "@hms/i18n/react";

export const OOM_STEP_GB = 2;

export function issueCopy(t2, issue, ctx) {
  switch (issue.code) {
    case "OUT_OF_MEMORY":
      return {
        title: t2("The server ran out of memory"),
        body: t2("{game} needs a bit more room. Give it {count} GB more and restart? Your world is saved.", {
          game: ctx.gameName,
          count: OOM_STEP_GB,
        }),
        fix: t2("Use {count} GB & restart", { count: ctx.ramGb + OOM_STEP_GB }),
      };
    case "PORT_IN_USE":
      return {
        title: t2("Another program is using the server's port"),
        body: t2(
          "Something else on this PC, often another Minecraft server, is using port {port}. Close it, then try again.",
          { port: String(issue.detail?.port ?? 25565) },
        ),
        fix: t2("Try again"),
      };
    case "WRONG_JAVA":
      return {
        title: t2("The server needs Java 25"),
        body: t2(
          "The Java it tried to use is too old. We'll add Java 25 inside HypeMyStream; nothing else on your PC changes.",
        ),
        fix: t2("Install Java 25"),
      };
    case "EULA_NOT_ACCEPTED":
      return {
        title: t2("Accept the Minecraft EULA"),
        body: t2("Mojang requires every server to accept its license before it can start."),
        fix: t2("Review & accept"),
      };
    case "PLUGIN_FAILED":
      return {
        title: t2("The {game} plugin didn't start", { game: ctx.gameName }),
        body: t2("The server is running, but the game mode failed to load. Reinstalling it usually fixes this."),
        fix: t2("Reinstall the plugin"),
      };
  }
}

export function McIssueCard({ issue, gameName, ramGb, onFix, pending: pending2 = false, compact: compact2 = false }) {
  const t2 = useT();
  const [details, setDetails] = useState(false);
  const copy = issueCopy(t2, issue, { gameName, ramGb });
  return (
    <div className={`mcq-issue${compact2 ? " is-compact" : ""}`} role="alert">
      <span className="mcq-issue-ic" aria-hidden="true">
        !
      </span>
      <div className="mcq-issue-tx">
        <b>{copy.title}</b>
        <p>{copy.body}</p>
        {details && <p className="mcq-detail">{issue.message}</p>}
        <div className="mcq-issue-acts">
          <button type="button" className="ql-btn ql-btn-primary ql-btn-xs" onClick={onFix} disabled={pending2}>
            {pending2 && <span className="qg-spin" aria-hidden="true" />}
            {copy.fix}
          </button>
          <button
            type="button"
            className="ql-btn ql-btn-ghost ql-btn-xs"
            aria-expanded={details}
            onClick={() => setDetails((d) => !d)}
          >
            {details ? t2("Hide details") : t2("Show details")}
          </button>
        </div>
      </div>
    </div>
  );
}
