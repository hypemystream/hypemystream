import { useT } from "@hms/i18n/react";

export function PanelSwitch({ active, onPick, giftCount, live }) {
  const t2 = useT();
  const segment2 = (view, label2, lead, count) => (
    <button
      type="button"
      data-view={view}
      aria-pressed={active === view}
      className={active === view ? "is-on" : undefined}
      onClick={() => onPick(view)}
      title={label2}
    >
      {lead}
      <span className="qg-seg-l">{label2}</span>
      {count !== null && <span className="qg-count ql-num">{count}</span>}
    </button>
  );
  return (
    <fieldset className="qg-segs" aria-label={t2("Show")}>
      {segment2("gifts", t2("Gift events"), null, giftCount)}
      {segment2(
        "activity",
        t2("Live activity"),
        <span className={`qg-ld${live ? " is-live" : ""}`} aria-hidden="true" />,
        null,
      )}
    </fieldset>
  );
}
