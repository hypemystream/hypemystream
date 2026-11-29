import { useRef, useState, useEffect } from "react";
import { useT, useTCatalog, useTGift } from "@hms/i18n/react";

export function MappingConfig({ gameId, gameName, onBack }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const tGift = useTGift();
  const apiRef = useRef(window.api);
  const [rows, setRows] = useState(null);
  const [commands, setCommands] = useState([]);
  const [error2, setError] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [testingId, setTestingId] = useState(null);
  const [testResult, setTestResult] = useState({});
  useEffect(() => {
    let cancelled = false;
    const api = apiRef.current;
    Promise.all([api.getMappings({ gameId }), api.getGifts(), api.getGameCommands(gameId)])
      .then(([mappingsResult, giftsResult, commandsResult]) => {
        if (cancelled) return;
        if (!mappingsResult.ok) {
          setError(mappingsResult.message);
          return;
        }
        if (!giftsResult.ok) {
          setError(giftsResult.message);
          return;
        }
        const giftMap = new Map();
        for (const gift2 of giftsResult.data) giftMap.set(gift2.id, gift2);
        setRows(
          mappingsResult.data.map((m2) => ({
            ...m2,
            giftName: (m2.giftId ? giftMap.get(m2.giftId)?.name : null) ?? t2("Unknown Gift"),
            giftIconUrl: (m2.giftId ? giftMap.get(m2.giftId)?.iconUrl : null) ?? null,
          })),
        );
        if (commandsResult.ok) setCommands(commandsResult.data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : t2("Failed to load mappings"));
      });
    return () => {
      cancelled = true;
    };
  }, [gameId, t2]);
  const handleToggle = async (mapping) => {
    if (togglingId !== null) return;
    const newEnabled = !mapping.enabled;
    setTogglingId(mapping.id);
    setRows((prev) => (prev ? prev.map((r) => (r.id === mapping.id ? { ...r, enabled: newEnabled } : r)) : prev));
    const result = await apiRef.current.updateMapping({ mappingId: mapping.id, enabled: newEnabled });
    if (!result.ok) {
      setRows((prev) =>
        prev ? prev.map((r) => (r.id === mapping.id ? { ...r, enabled: mapping.enabled } : r)) : prev,
      );
    }
    setTogglingId(null);
  };
  const handleTest = async (row) => {
    if (testingId !== null || !row.giftId) return;
    const giftId = row.giftId;
    setTestingId(giftId);
    setTestResult((prev) => {
      const next = { ...prev };
      delete next[giftId];
      return next;
    });
    const result = await apiRef.current.testGift({ giftId, gameId });
    if (result.ok) {
      setTestResult((prev) => ({ ...prev, [giftId]: { type: "success", text: result.data.text } }));
    } else {
      setTestResult((prev) => ({ ...prev, [giftId]: { type: "error", message: result.message } }));
    }
    setTestingId(null);
  };
  const commandMap = new Map(commands.map((e) => [e.code, e]));
  if (error2) {
    return (
      <div>
        <button type="button" className="back-btn" onClick={onBack}>
          {"← "}
          {t2("Back")}
        </button>
        <p style={{ color: "var(--red)" }}>{t2("Error: {message}", { message: error2 })}</p>
      </div>
    );
  }
  if (rows === null) {
    return <p style={{ color: "var(--text-secondary)" }}>{t2("Loading mappings...")}</p>;
  }
  return (
    <div>
      <button type="button" className="back-btn" onClick={onBack}>
        {"← "}
        {t2("Back to {name}", { name: gameName })}
      </button>
      <h1 className="page-title">{gameName}</h1>
      <p className="page-subtitle">{t2("Configure gift mappings for this game")}</p>
      <section style={{ marginBottom: 32 }}>
        <div className="card-title">{t2("Gift Mappings")}</div>
        {rows.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {t2("No gift mappings configured for this game.")}
          </p>
        ) : (
          <div className="mapping-list" style={{ maxWidth: 560 }}>
            {rows.map((row) => {
              const feedback = row.giftId ? testResult[row.giftId] : undefined;
              const command2 = row.commandCode ? commandMap.get(row.commandCode) : null;
              return (
                <div key={row.id}>
                  <div className={`mapping-row${row.enabled ? "" : " mapping-row--disabled"}`}>
                    <div className="mapping-icon">
                      {row.giftIconUrl ? (
                        <img src={row.giftIconUrl} alt={tGift(row.giftName)} />
                      ) : (
                        <span style={{ fontSize: 14, color: "var(--text-tertiary)" }}>?</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 14 }}>{tGift(row.giftName)}</span>
                      {command2 && (
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                          <code style={{ fontSize: 11, color: "var(--accent)" }}>
                            {command2.name ? tCatalog(command2.name) : command2.code}
                          </code>
                          <span
                            style={{
                              fontSize: 11,
                              color: "var(--text-tertiary)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {command2.description && tCatalog(command2.description)}
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      disabled={!row.enabled || testingId !== null}
                      onClick={() => handleTest(row)}
                    >
                      {testingId === row.giftId ? t2("Testing...") : t2("Test")}
                    </button>
                    <button
                      type="button"
                      className={`toggle ${row.enabled ? "toggle--on" : "toggle--off"}`}
                      disabled={togglingId !== null}
                      onClick={() => handleToggle(row)}
                      style={{ opacity: togglingId !== null ? 0.6 : 1 }}
                    >
                      <span className="toggle-knob" style={{ left: row.enabled ? 20 : 2 }} />
                    </button>
                  </div>
                  {feedback && (
                    <div
                      style={{
                        padding: "4px 16px 10px",
                        fontSize: 12,
                        color: feedback.type === "success" ? "var(--green-text)" : "var(--red)",
                      }}
                    >
                      {feedback.type === "success"
                        ? `${t2('Sent: "{text}"', { text: feedback.text })}${command2 ? ` [${command2.code}]` : ""}`
                        : t2("Error: {message}", { message: feedback.message })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
