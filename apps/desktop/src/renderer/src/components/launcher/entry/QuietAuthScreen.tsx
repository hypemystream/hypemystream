import { useMemo, useState } from "react";
import { LegalModal } from "../../LegalModal";
import { PosterWall } from "../system/frame";
import { showcasePoster, readShowcase, readExamples } from "../system/showcase";
import { AuthBar, UpdateChip, LiveUpdateChip } from "./TopBar";
import { WhatsNewStrip } from "./WhatsNew";
import { LoginForm, SignupForm, ForgotForm, ResetForm, VerifyCard } from "./forms";
import { HeroCopy, CoverFlow, HowStrip } from "./hero";
import { useQlChromeRoot } from "./root-class";
import { useT } from "@hms/i18n/react";

function pickFlow(games, examples) {
  const withArt = games.filter((g) => showcasePoster(g));
  const ranked = [...withArt.filter((g) => examples[g.id]), ...withArt.filter((g) => !examples[g.id])];
  return ranked.slice(0, 5);
}

export function QuietAuthScreen({
  view,
  onNavigate,
  onAuth,
  resetTokens,
  verifyUser,
  onLogout,
  initialEmail,
  version,
  updateDismissed,
  onDismissUpdate,
  fixture,
}) {
  const t2 = useT();
  useQlChromeRoot();
  const games = useMemo(() => fixture?.games ?? readShowcase(), [fixture?.games]);
  const examples = useMemo(() => fixture?.examples ?? readExamples(), [fixture?.examples]);
  const flow = useMemo(() => pickFlow(games, examples), [games, examples]);
  const [front, setFront] = useState(0);
  const frontGame = flow[front] ?? null;
  const [carryEmail, setCarryEmail] = useState(fixture?.loginEmail ?? initialEmail ?? "");
  const [notice, setNotice] = useState(fixture?.notice ?? null);
  const [legal, setLegal] = useState(fixture?.legal ?? null);
  const signup = view === "signup";
  const tabs = view === "login" || view === "signup";
  const go = (next, email) => {
    if (email !== undefined) setCarryEmail(email);
    if (next !== "login") setNotice(null);
    onNavigate(next);
  };
  return (
    <div className="qent qent-screen" data-view={view}>
      <PosterWall games={games} />
      <div className="qent-scrim" aria-hidden="true" />
      <AuthBar
        langOpen={fixture?.langOpen}
        version={version}
        update={
          fixture?.update ? (
            <UpdateChip update={fixture.update} dismissed={false} onDismiss={() => undefined} />
          ) : (
            <LiveUpdateChip dismissed={updateDismissed} onDismiss={onDismissUpdate} />
          )
        }
      />
      <main className="qent-auth">
        <section className="qent-hero" aria-label={t2("About HypeMyStream")}>
          <div className={`qent-hgrid${flow.length === 0 ? " qent-hgrid--solo" : ""}`}>
            <HeroCopy signup={signup} />
            {flow.length > 0 && <CoverFlow games={flow} index={front} onIndex={setFront} />}
            <div className="qent-howrow">
              <HowStrip
                signup={signup}
                game={frontGame}
                example={frontGame ? (examples[frontGame.id] ?? null) : null}
              />
            </div>
          </div>
        </section>
        <section className="qent-side">
          <div className="qent-card">
            {tabs && (
              <div className="qent-seg" role="tablist" aria-label={t2("Account")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "login"}
                  onClick={() => view !== "login" && go("login")}
                >
                  {t2("Log in")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "signup"}
                  onClick={() => view !== "signup" && go("signup")}
                >
                  {t2("Create account")}
                </button>
              </div>
            )}
            {view === "login" && (
              <>
                <div className="qent-ttl">
                  <div>
                    <h2>{t2("Welcome back")}</h2>
                    <p>{t2("Log in to get back to your games.")}</p>
                  </div>
                </div>
                <LoginForm
                  key={`login:${notice ?? ""}`}
                  onAuth={onAuth}
                  onForgot={(email) => go("forgot-password", email)}
                  initialEmail={carryEmail}
                  notice={notice}
                  initial={fixture?.login}
                />
              </>
            )}
            {view === "signup" && (
              <SignupForm
                onAuth={onAuth}
                onExists={(email) => {
                  setCarryEmail(email);
                  setNotice("exists");
                  onNavigate("login");
                }}
                onOpenLegal={setLegal}
                initial={fixture?.signup}
              />
            )}
            {view === "forgot-password" && (
              <ForgotForm initialEmail={carryEmail} onBack={() => go("login")} initial={fixture?.forgot} />
            )}
            {view === "reset-password" && resetTokens && (
              <ResetForm
                accessToken={resetTokens.accessToken}
                refreshToken={resetTokens.refreshToken}
                onDone={() => go("login")}
                onRequestNewLink={() => go("forgot-password")}
                initial={fixture?.reset}
              />
            )}
            {view === "verify" && verifyUser && (
              <VerifyCard
                user={verifyUser}
                onVerified={onAuth}
                onLogout={() => onLogout?.()}
                initial={fixture?.verify}
              />
            )}
          </div>
        </section>
        <WhatsNewStrip games={games} items={fixture?.whatsNew} openFirst={fixture?.articleOpen} />
      </main>
      {legal && <LegalModal page={legal} onClose={() => setLegal(null)} />}
    </div>
  );
}
