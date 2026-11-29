import { createContext, useContext, useState, useEffect, useRef } from "react";
import { useTiers } from "../data/auth";
import { refreshEntitlementViews } from "../data/list-cap";
import {
  useStartCheckout,
  useSubscription,
  isLiveSubscription,
  usePriceQuote,
  paymentsKeys,
  checkoutUrlOf,
} from "../data/payments";
import { Modal } from "./Modal";
import { QuietUpgrade } from "./launcher/popups/QuietUpgrade";
import { peekUpgradeReason, setUpgradeReason } from "./launcher/popups/upgrade-reason";
import { useUpgradeWhy } from "./launcher/popups/upgrade-why";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

export const UpgradeContext = createContext({ openUpgrade: () => {} });

export const useUpgrade = () => useContext(UpgradeContext);
const AWAIT_TIMEOUT_MS = 15 * 60 * 1000;
const INTERVAL_LABELS = { weekly: "week", monthly: "month", yearly: "year" };

export function formatTierPrice(price) {
  const money = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: price.currency,
    minimumFractionDigits: price.amount % 100 === 0 ? 0 : 2,
  }).format(price.amount / 100);
  return `${money}/${INTERVAL_LABELS[price.intervalUnit] ?? price.intervalUnit}`;
}

function QuietUpgradeSheet(props) {
  const [reason] = useState(peekUpgradeReason);
  useEffect(() => () => setUpgradeReason(null), []);
  const why = useUpgradeWhy(reason);
  return <QuietUpgrade {...props} why={why} />;
}

export function UpgradeModal({ onClose }) {
  const t2 = useT();
  const qc = useQueryClient();
  const [state, setState] = useState({ kind: "idle" });
  const startCheckout = useStartCheckout();
  const tiersQuery = useTiers();
  const subscription2 = useSubscription({ poll: state.kind === "awaiting" });
  const quietLauncher = useQuietPopups();
  const current2 = subscription2.data?.subscription;
  const hasLiveSubscription = isLiveSubscription(current2);
  const wantsQuote = quietLauncher && subscription2.isSuccess && !hasLiveSubscription;
  const quoteQuery = usePriceQuote({ enabled: wantsQuote });
  const quote = quoteQuery.data ?? null;
  const quoteLoading = quietLauncher && !hasLiveSubscription && quoteQuery.data === undefined && !quoteQuery.isError;
  const paidTiers = (tiersQuery.data?.tiers ?? []).filter((tier) => tier.roleKey !== "everyone");
  const sawActive = state.kind === "awaiting" && current2?.status === "active";
  useEffect(() => {
    if (!sawActive) return;
    setState({ kind: "success" });
    refreshEntitlementViews(qc);
    qc.invalidateQueries({ queryKey: paymentsKeys.all });
  }, [sawActive, qc]);
  useEffect(() => {
    return window.api.onPaymentCancelledDeepLink(() => {
      setState((s2) => (s2.kind === "awaiting" ? { kind: "cancelled", source: "hosted" } : s2));
    });
  }, []);
  const awaitingUrl = state.kind === "awaiting" ? state.checkoutUrl : null;
  useEffect(() => {
    if (!awaitingUrl) return;
    const timeout = setTimeout(() => {
      setState((s2) => (s2.kind === "awaiting" ? { kind: "timed-out" } : s2));
    }, AWAIT_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [awaitingUrl]);
  const beginCheckout = async (tier) => {
    setState({ kind: "starting", tier });
    try {
      const { checkout } = await startCheckout.mutateAsync({ tier });
      const checkoutUrl = checkoutUrlOf(checkout);
      if (!checkoutUrl) {
        setState({ kind: "error", code: "MALFORMED_CHECKOUT", message: t2("Checkout failed. Please try again.") });
        return;
      }
      const opened = await window.api.openUrl(checkoutUrl);
      if (!opened.ok) {
        setState({ kind: "error", code: opened.code, message: t2("Couldn't open your browser — please try again.") });
        return;
      }
      setState({ kind: "awaiting", tier, checkoutUrl });
    } catch (err) {
      const code = err && typeof err === "object" && "code" in err ? String(err.code) : "UNKNOWN";
      const message = err instanceof Error ? err.message : t2("Checkout failed. Please try again.");
      if (code === "ALREADY_SUBSCRIBED") qc.invalidateQueries({ queryKey: paymentsKeys.subscription() });
      setState({ kind: "error", code, message });
    }
  };
  const startingRef = useRef(false);
  const handleChoose = (tier) => {
    if (startingRef.current) return;
    startingRef.current = true;
    void beginCheckout(tier).finally(() => {
      startingRef.current = false;
    });
  };
  if (quietLauncher) {
    return (
      <QuietUpgradeSheet
        state={state}
        tiers={tiersQuery.data?.tiers ?? []}
        loading={tiersQuery.isLoading}
        hasLiveSubscription={hasLiveSubscription}
        currentTierRoleKey={current2?.tierRoleKey ?? null}
        quote={quote}
        quoteLoading={quoteLoading}
        onChoose={handleChoose}
        onReopen={(url) => void window.api.openUrl(url)}
        onStopWaiting={() => setState({ kind: "cancelled", source: "user" })}
        onBackToPlans={() => setState({ kind: "idle" })}
        onClose={onClose}
      />
    );
  }
  return (
    <Modal title={t2("Upgrade your plan")} onClose={onClose}>
      {(state.kind === "idle" || state.kind === "starting") && (
        <div>
          {hasLiveSubscription ? (
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
              {t2("You already have a subscription. Manage it from Settings.")}
            </p>
          ) : (
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
              {t2("Billed monthly. Pay securely in your browser — cancel anytime from Settings.")}
            </p>
          )}
          {tiersQuery.isLoading && <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>{t2("Loading…")}</p>}
          {!tiersQuery.isLoading && paidTiers.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              {t2("Plans are not available right now. Please try again later.")}
            </p>
          )}
          <div style={{ display: "flex", gap: 12 }}>
            {paidTiers.map((tier) => {
              const isCurrent = hasLiveSubscription && current2?.tierRoleKey === tier.roleKey;
              const disabled = hasLiveSubscription || state.kind === "starting";
              return (
                <div
                  key={tier.roleKey}
                  style={{
                    flex: 1,
                    border: "1px solid var(--border-color, #333)",
                    borderRadius: 8,
                    padding: 16,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{tier.label}</div>
                  {tier.price != null && <div style={{ fontSize: 13 }}>{formatTierPrice(tier.price)}</div>}
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={disabled}
                    onClick={() => handleChoose(tier.roleKey)}
                    style={{ marginTop: "auto" }}
                  >
                    {isCurrent
                      ? t2("Current plan")
                      : state.kind === "starting" && state.tier === tier.roleKey
                        ? t2("Starting...")
                        : t2("Upgrade")}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {state.kind === "awaiting" && (
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{t2("Complete setup in your browser")}</p>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
            {t2("We opened a secure checkout page in your browser. This updates automatically once you finish.")}
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void window.api.openUrl(state.checkoutUrl)}
            >
              {t2("Reopen page")}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setState({ kind: "cancelled", source: "user" })}
            >
              {t2("Cancel")}
            </button>
          </div>
        </div>
      )}
      {state.kind === "success" && (
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{t2("You're upgraded!")}</p>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
            {t2("Your new limits are active. Manage your subscription anytime from Settings.")}
          </p>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            {t2("Done")}
          </button>
        </div>
      )}
      {state.kind === "cancelled" && (
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{t2("Checkout cancelled")}</p>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
            {state.source === "hosted"
              ? t2("Nothing was charged. You can try again anytime.")
              : t2(
                  "If you finished setup in your browser, your upgrade will still activate shortly. Otherwise nothing was charged — you can try again anytime.",
                )}
          </p>
          <button type="button" className="btn btn--secondary" onClick={() => setState({ kind: "idle" })}>
            {t2("Back to plans")}
          </button>
        </div>
      )}
      {state.kind === "timed-out" && (
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{t2("Still waiting on your bank")}</p>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
            {t2(
              "If you completed setup, your upgrade will activate shortly — no need to pay again. Otherwise you can retry.",
            )}
          </p>
          <button type="button" className="btn btn--secondary" onClick={() => setState({ kind: "idle" })}>
            {t2("Back to plans")}
          </button>
        </div>
      )}
      {state.kind === "error" && (
        <div style={{ textAlign: "center" }}>
          <p className="auth-error" style={{ marginBottom: 16 }}>
            {state.code === "ALREADY_SUBSCRIBED"
              ? t2("You already have a subscription. Manage it from Settings.")
              : state.code === "RATE_LIMITED"
                ? t2("Too many checkout attempts — please wait a while and try again.")
                : state.code === "PAYMENTS_DISABLED"
                  ? t2("Plans are not available right now. Please try again later.")
                  : state.message}
          </p>
          <button type="button" className="btn btn--secondary" onClick={() => setState({ kind: "idle" })}>
            {t2("Back to plans")}
          </button>
        </div>
      )}
    </Modal>
  );
}
