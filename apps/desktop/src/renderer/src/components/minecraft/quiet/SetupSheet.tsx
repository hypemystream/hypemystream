import { useId, useState } from "react";
import { useMcSetupPlan, useMcSetupProgress, useMcSetupV2, useMcPickServerDir } from "../../../data/setup";
import { Art, squareArt } from "../../launcher/art";
import { QuietSheet, SheetHeader, SheetBody, Spinner, SheetFooter } from "../../launcher/popups/QuietSheet";
import { PopIcon } from "../../launcher/popups/icons";
import { toMb, JAVA_PATH_EXAMPLE, useStepSpeeds, secondsLeft } from "./mc-model";
import { useT } from "@hms/i18n/react";

const MINECRAFT_EULA_URL = "https://aka.ms/MinecraftEULA";
const STEP_ICON = {
  java: "bolt",
  server: "server",
  plugin: "gift",
  map: "globe",
  via: "refresh",
  serversDat: "link",
};
function stepTitle(t2, key, gameName, plan) {
  switch (key) {
    case "java":
      return plan?.items.find((i) => i.key === "java")?.label ?? t2("Java");
    case "server":
      return plan ? t2("Minecraft server {version}", { version: plan.serverVersion }) : t2("Minecraft server");
    case "plugin":
      return t2("{game} game mode", { game: gameName });
    case "map":
      return t2("{game} map", { game: gameName });
    case "via":
      return t2("Any-version support");
    case "serversDat":
      return t2("Add the server to your Minecraft list");
  }
}
function stepNote(t2, key, plan) {
  switch (key) {
    case "java":
      return t2("runs the server, kept inside HypeMyStream");
    case "server":
      return t2("latest stable");
    case "map":
      return t2("the world this game is played in");
    case "via":
      return t2("join from 1.8 to {version}", { version: plan.serverVersion });
    default:
      return null;
  }
}
function withSlot(t2, key, slot) {
  const marker = "";
  const [before, after] = t2(key, { link: marker }).split(marker);
  return (
    <>
      {before}
      {slot}
      {after}
    </>
  );
}
function SetupFormView({
  game: game2,
  plan,
  onSubmit,
  onCancel,
  onPickDir,
  submitting = false,
  error: error2,
  defaultAdvancedOpen = false,
}) {
  const t2 = useT();
  const titleId = useId();
  const userId = useId();
  const [adminOn, setAdminOn] = useState(true);
  const [adminMode, setAdminMode] = useState("first-join");
  const [username2, setUsername] = useState("");
  const [eula, setEula] = useState(false);
  const [advanced, setAdvanced] = useState(defaultAdvancedOpen);
  const [dir, setDir] = useState(null);
  const [ram, setRam] = useState(null);
  const [javaKind, setJavaKind] = useState(null);
  const [javaPath, setJavaPath] = useState("");
  const targetDir = dir ?? plan?.defaultDir ?? "";
  const ramGb = ram ?? plan?.recommendedRamGb ?? 4;
  const maxRam = Math.max(2, Math.min(16, (plan?.systemRamGb ?? 8) - 2));
  const java = javaKind ?? (plan?.javaFound ? "system" : "auto");
  const usingOwnJava = java === "system" && !!plan?.javaFound;
  const items2 = (plan?.items ?? []).filter((i) => i.key !== "serversDat");
  const totalBytes = items2.reduce((sum, i) => sum + (i.key === "java" && java !== "auto" ? 0 : (i.sizeBytes ?? 0)), 0);
  const usernameMissing = adminOn && adminMode === "username" && username2.trim() === "";
  const manualMissing = java === "manual" && javaPath.trim() === "";
  const canSubmit = !!plan && eula && !usernameMissing && !manualMissing && !submitting;
  const admin = !adminOn
    ? { mode: "off" }
    : adminMode === "username"
      ? { mode: "username", username: username2.trim() }
      : { mode: "first-join" };
  const javaChoice =
    java === "manual"
      ? { kind: "manual", path: javaPath.trim() }
      : java === "system"
        ? { kind: "system" }
        : { kind: "auto" };
  const submit = () => {
    if (!canSubmit) return;
    onSubmit({ targetDir, ramGb, admin, acceptEula: true, java: javaChoice });
  };
  const pick = async () => {
    const picked = await onPickDir();
    if (picked) setDir(picked);
  };
  const javaSummary =
    java === "auto"
      ? t2("install for me")
      : java === "system"
        ? t2("use mine ({version})", { version: plan?.javaFound?.version ?? "" })
        : t2("chosen manually");
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={submitting ? undefined : onCancel} className="mcq-sheet">
      <SheetHeader
        lead={
          <span className="mcq-lead" aria-hidden="true">
            <Art src={squareArt(game2)} name={game2.name} />
          </span>
        }
        title={t2("Set up your {game} server", { game: game2.name })}
        titleId={titleId}
        lede={t2(
          "Your game runs on a small private server on this PC. Only you can join, and we handle everything for you.",
        )}
        onClose={submitting ? undefined : onCancel}
      />
      <SheetBody>
        <ul className="mcq-list" aria-label={t2("What gets installed")}>
          {plan === null ? (
            <li className="mcq-li is-loading">
              <span className="mcq-ic">
                <Spinner />
              </span>
              <span className="mcq-li-tx">{t2("Checking what your PC needs…")}</span>
            </li>
          ) : (
            items2.map((item) => {
              const own = item.key === "java" && usingOwnJava;
              const note = own ? null : stepNote(t2, item.key, plan);
              return (
                <li key={item.key} className="mcq-li">
                  <span className="mcq-ic" aria-hidden="true">
                    <PopIcon name={STEP_ICON[item.key]} />
                  </span>
                  <span className="mcq-li-tx">
                    <b>
                      {own
                        ? t2("Using your Java {version}", { version: plan.javaFound?.version ?? "" })
                        : stepTitle(t2, item.key, game2.name, plan)}
                    </b>
                    {note && (
                      <span className="mcq-sm">
                        {" · "}
                        {note}
                      </span>
                    )}
                  </span>
                  <span className="mcq-sm mcq-size">
                    {own || (java === "manual" && item.key === "java")
                      ? t2("Already on your PC")
                      : item.sizeBytes
                        ? t2("{size} MB", { size: toMb(item.sizeBytes) })
                        : ""}
                  </span>
                </li>
              );
            })
          )}
        </ul>
        <div className="mcq-opt">
          <div className="mcq-opt-hd">
            <div>
              <b id={`${userId}-admin`}>{t2("Give me admin when I join")}</b>
              <span className="mcq-sm">{t2("Lets you use commands like /gamemode in your world")}</span>
            </div>
            <button
              type="button"
              className="mcq-tog"
              role="switch"
              aria-checked={adminOn}
              aria-labelledby={`${userId}-admin`}
              onClick={() => setAdminOn((on2) => !on2)}
            />
          </div>
          {adminOn && (
            <fieldset className="mcq-radios">
              <legend className="qp-vh">{t2("Who gets admin")}</legend>
              <label className="mcq-radio">
                <input
                  type="radio"
                  name={`${userId}-mode`}
                  checked={adminMode === "first-join"}
                  onChange={() => setAdminMode("first-join")}
                />
                {t2("The first player to join (that's you)")}
              </label>
              <label className="mcq-radio">
                <input
                  type="radio"
                  name={`${userId}-mode`}
                  checked={adminMode === "username"}
                  onChange={() => setAdminMode("username")}
                />
                {t2("Only this Minecraft username")}
                <input
                  type="text"
                  className="mcq-input"
                  aria-label={t2("Minecraft username")}
                  placeholder={t2("e.g. Steve")}
                  value={username2}
                  maxLength={16}
                  spellCheck={false}
                  onFocus={() => setAdminMode("username")}
                  onChange={(e) => setUsername(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
                />
              </label>
            </fieldset>
          )}
        </div>
        <label className="qp-chk mcq-eula">
          <input type="checkbox" checked={eula} onChange={(e) => setEula(e.target.checked)} />
          <span>
            {withSlot(
              t2,
              "I agree to the {link}. Mojang requires this for every server.",
              <a href={MINECRAFT_EULA_URL} target="_blank" rel="noreferrer">
                {t2("Minecraft End User License Agreement")}
              </a>,
            )}
          </span>
        </label>
        <div className={`mcq-adv${advanced ? " is-open" : ""}`}>
          <button type="button" className="mcq-adv-hd" aria-expanded={advanced} onClick={() => setAdvanced((o) => !o)}>
            <PopIcon name={advanced ? "down" : "right"} />
            <b>{t2("Advanced")}</b>
            {!advanced && (
              <span className="mcq-sm mcq-ellip">
                {" · "}
                {t2("Folder: {path}", { path: targetDir || "…" })}
                {" · "}
                {t2("RAM: {count} GB", { count: ramGb })}
                {" · "}
                {t2("Java: {choice}", { choice: javaSummary })}
              </span>
            )}
          </button>
          {advanced && (
            <div className="mcq-adv-body">
              <div className="mcq-field">
                <span className="mcq-flbl">{t2("Folder")}</span>
                <span className="mcq-path" title={targetDir}>
                  {targetDir || "…"}
                </span>
                <button type="button" className="qp-btn qp-sec qp-sm" onClick={() => void pick()} disabled={submitting}>
                  {t2("Change…")}
                </button>
              </div>
              <label className="mcq-field">
                <span className="mcq-flbl">{t2("Memory")}</span>
                <input
                  type="range"
                  className="mcq-range"
                  min={1}
                  max={maxRam}
                  step={1}
                  value={Math.min(ramGb, maxRam)}
                  onChange={(e) => setRam(Number(e.target.value))}
                />
                <span className="mcq-chip">{t2("{count} GB", { count: ramGb })}</span>
              </label>
              {plan && ramGb === plan.recommendedRamGb && (
                <p className="mcq-sm mcq-fnote">{t2("Recommended for your PC")}</p>
              )}
              <div className="mcq-field is-top">
                <span className="mcq-flbl" aria-hidden="true">
                  {t2("Java")}
                </span>
                <fieldset className="mcq-radios mcq-java">
                  <legend className="qp-vh">{t2("Java")}</legend>
                  <label className="mcq-radio">
                    <input
                      type="radio"
                      name={`${userId}-java`}
                      checked={java === "auto"}
                      onChange={() => setJavaKind("auto")}
                    />
                    {t2("Install it for me (recommended)")}
                  </label>
                  {plan?.javaFound && (
                    <label className="mcq-radio">
                      <input
                        type="radio"
                        name={`${userId}-java`}
                        checked={java === "system"}
                        onChange={() => setJavaKind("system")}
                      />
                      {t2("Use my Java {version}", { version: plan.javaFound.version })}
                    </label>
                  )}
                  <label className="mcq-radio">
                    <input
                      type="radio"
                      name={`${userId}-java`}
                      checked={java === "manual"}
                      onChange={() => setJavaKind("manual")}
                    />
                    {t2("Choose manually")}
                    {java === "manual" && (
                      <input
                        type="text"
                        className="mcq-input mcq-input-wide"
                        aria-label={t2("Path to java.exe")}
                        placeholder={JAVA_PATH_EXAMPLE}
                        value={javaPath}
                        spellCheck={false}
                        onChange={(e) => setJavaPath(e.target.value)}
                      />
                    )}
                  </label>
                </fieldset>
              </div>
            </div>
          )}
        </div>
        {error2 && (
          <p className="qp-error" role="alert">
            <PopIcon name="warn" />
            <span>{error2}</span>
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        <span className="qp-hint">
          {totalBytes > 0
            ? t2("About {size} MB · ~2 minutes", { size: toMb(totalBytes) })
            : t2("About 2 minutes, one time")}
        </span>
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onCancel} disabled={submitting}>
          {t2("Cancel")}
        </button>
        <button
          type="button"
          className="qp-btn qp-pri"
          onClick={submit}
          disabled={!canSubmit}
          title={!eula ? t2("Tick the EULA box to continue") : undefined}
        >
          {submitting && <Spinner />}
          {t2("Set up server")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
function StepRow({ step, title, speed }) {
  const t2 = useT();
  const sized = step.bytesTotal !== undefined && step.bytesTotal > 0;
  const pct =
    step.state === "done"
      ? 100
      : sized && step.state === "active"
        ? Math.min(100, Math.round(((step.bytesDone ?? 0) / (step.bytesTotal ?? 1)) * 100))
        : 0;
  let right;
  switch (step.state) {
    case "done":
      right = t2("Done");
      break;
    case "skipped":
      right = step.detail ?? t2("Not needed");
      break;
    case "error":
      right = t2("Failed");
      break;
    case "active":
      right =
        step.busyRetryInSeconds !== undefined
          ? t2("Download server is busy, retrying in {count} s", { count: step.busyRetryInSeconds })
          : sized
            ? speed
              ? t2("{done} of {total} MB · {speed} MB/s", {
                  done: toMb(step.bytesDone ?? 0),
                  total: toMb(step.bytesTotal ?? 0),
                  speed: toMb(speed),
                })
              : t2("{done} of {total} MB", { done: toMb(step.bytesDone ?? 0), total: toMb(step.bytesTotal ?? 0) })
            : (step.detail ?? t2("Working…"));
      break;
    default:
      right = t2("Waiting");
  }
  const bar = step.key !== "serversDat" && step.key !== "map" && step.state !== "skipped";
  return (
    <li className={`mcq-pr is-${step.state}`}>
      <div className="mcq-pr-row">
        <span className="mcq-pr-ic" aria-hidden="true">
          {step.state === "done" ? (
            <PopIcon name="check" />
          ) : step.state === "error" ? (
            <PopIcon name="warn" />
          ) : step.state === "active" ? (
            <span className="mcq-pulse" />
          ) : step.state === "skipped" ? (
            "–"
          ) : (
            <span className="mcq-ring" />
          )}
        </span>
        <span className="mcq-pr-t">{title}</span>
        <span className="mcq-sp" />
        <span className="mcq-sm mcq-num">{right}</span>
      </div>
      {bar && (
        <div className="mcq-bar" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </div>
      )}
    </li>
  );
}
function SetupProgressView({ gameName, plan, progress, onClose, onRetry, retrying = false, onStart, now }) {
  const t2 = useT();
  const titleId = useId();
  const speeds = useStepSpeeds(progress, now);
  const left = progress.done || progress.error ? null : secondsLeft(progress, speeds);
  const version = plan?.serverVersion ?? "";
  const title = progress.error
    ? t2("Setup didn't finish")
    : progress.done
      ? t2("{game} is ready", { game: gameName })
      : progress.kind === "migrate"
        ? t2("Updating {game} to Minecraft {version}…", { game: gameName, version })
        : t2("Setting up {game}…", { game: gameName });
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={onClose} className="mcq-sheet">
      <SheetHeader
        title={title}
        titleId={titleId}
        tools={
          left !== null ? (
            <span className="mcq-sm mcq-num">
              {left < 60
                ? t2("About {count} s left", { count: left })
                : t2("About {count} min left", { count: Math.ceil(left / 60) })}
            </span>
          ) : undefined
        }
        onClose={onClose}
      />
      <SheetBody>
        {progress.kind === "migrate" && !progress.done && !progress.error && (
          <p className="mcq-sm mcq-mignote">{t2("Your world was backed up first, so nothing is lost.")}</p>
        )}
        <ol className="mcq-prs">
          {progress.steps.map((step) => (
            <StepRow
              key={step.key}
              step={step}
              title={stepTitle(t2, step.key, gameName, plan)}
              speed={speeds[step.key]}
            />
          ))}
        </ol>
        {progress.error && (
          <div className="qp-note qp-note--warn mcq-gap" role="alert">
            <PopIcon name="warn" />
            <span>
              <b>{t2("We couldn't finish setting up your server.")}</b>{" "}
              {progress.error.code === "DOWNLOAD_BUSY"
                ? t2("The download servers are busy. Try again in a few minutes. Anything already downloaded is kept.")
                : t2("Check your internet connection and try again. Anything already downloaded is kept.")}
              <span className="mcq-detail">{progress.error.message}</span>
            </span>
          </div>
        )}
      </SheetBody>
      <SheetFooter>
        <span className="qp-hint">
          {progress.error
            ? t2("Nothing on your PC was changed outside the server folder.")
            : progress.done
              ? t2("Start the server, then join it in Minecraft.")
              : t2("You can close this window. Setup keeps running, and the game page shows its progress.")}
        </span>
        <span className="qp-sp" />
        {progress.error && onRetry ? (
          <>
            <button type="button" className="qp-btn qp-sec" onClick={onClose}>
              {t2("Close")}
            </button>
            <button type="button" className="qp-btn qp-pri" onClick={onRetry} disabled={retrying}>
              {retrying && <Spinner />}
              {t2("Retry")}
            </button>
          </>
        ) : progress.done && onStart ? (
          <>
            <button type="button" className="qp-btn qp-sec" onClick={onClose}>
              {t2("Close")}
            </button>
            <button type="button" className="qp-btn qp-pri" onClick={onStart}>
              <PopIcon name="play" />
              {t2("Start server")}
            </button>
          </>
        ) : (
          <button type="button" className="qp-btn qp-sec" onClick={onClose}>
            {progress.done ? t2("Done") : t2("Close")}
          </button>
        )}
      </SheetFooter>
    </QuietSheet>
  );
}

export function SetupSheet({ game: game2, onClose, onStart }) {
  const t2 = useT();
  const { data: plan } = useMcSetupPlan(game2.id);
  const { data: progress } = useMcSetupProgress(game2.id);
  const setup = useMcSetupV2();
  const pickDir = useMcPickServerDir();
  const [lastInput, setLastInput] = useState(null);
  const [forceForm, setForceForm] = useState(false);
  const submit = (values) => {
    const input = { gameId: game2.id, ...values };
    setLastInput(input);
    setForceForm(false);
    setup.mutate(input);
  };
  const showProgress = !!progress && !forceForm && (!progress.done || !!progress.error || lastInput !== null);
  if (showProgress && progress) {
    return (
      <SetupProgressView
        gameName={game2.name}
        plan={plan ?? null}
        progress={progress}
        onClose={onClose}
        retrying={setup.isPending}
        onRetry={() => {
          if (lastInput) setup.mutate(lastInput);
          else setForceForm(true);
        }}
        onStart={
          onStart
            ? () => {
                onClose();
                onStart();
              }
            : undefined
        }
      />
    );
  }
  return (
    <SetupFormView
      game={game2}
      plan={plan ?? null}
      onSubmit={submit}
      onCancel={onClose}
      onPickDir={() => pickDir.mutateAsync().catch(() => null)}
      submitting={setup.isPending}
      error={setup.error ? (setup.error.message ?? t2("Setup failed")) : null}
    />
  );
}
