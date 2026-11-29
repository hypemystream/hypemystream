import { useT } from "@hms/i18n/react";

export function LuckyReadiness({ items }) {
  const t = useT();
  return (
    <ul className="lucky-readiness" aria-label={t("Readiness")}>
      {items.map((item) => (
        <li key={item.id} className={`lucky-ready lucky-ready--${item.tone}`} data-ready={item.id}>
          <span className="lucky-ready__dot" aria-hidden="true" />
          <span className="lucky-ready__text">{item.text}</span>
        </li>
      ))}
    </ul>
  );
}
