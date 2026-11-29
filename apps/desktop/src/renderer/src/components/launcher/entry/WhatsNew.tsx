import { useState, useRef, useMemo, useEffect } from "react";
import { useNews, useChangelogs } from "../../../data/media";
import { QsMark } from "../system/icons";
import { ArticleSheet } from "./sheets";
import { buildWhatsNew } from "./whats-new-data";
import { useT, useLocale } from "@hms/i18n/react";

function relativeDay(date, locale, now = new Date()) {
  const day = 86400000;
  const start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(date) - start(now)) / day);
  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const text2 =
      Math.abs(days) < 7
        ? rtf.format(days, "day")
        : Math.abs(days) < 30
          ? rtf.format(Math.round(days / 7), "week")
          : Math.abs(days) < 365
            ? rtf.format(Math.round(days / 30), "month")
            : rtf.format(Math.round(days / 365), "year");
    return text2.charAt(0).toLocaleUpperCase(locale) + text2.slice(1);
  } catch {
    return date.toLocaleDateString();
  }
}

export function WhatsNewStrip({ games, items: fixture, openFirst }) {
  const t2 = useT();
  const locale = useLocale();
  const { data: news } = useNews();
  const { data: changelogs } = useChangelogs();
  const [open, setOpen] = useState(null);
  const autoOpened = useRef(false);
  const items2 = useMemo(() => {
    if (fixture) return fixture;
    return buildWhatsNew(news, changelogs, games).map((item) => ({
      ...item,
      title: item.kind === "app" ? t2("HypeMyStream app") : item.title,
      when: relativeDay(item.date, locale),
      kindLabel: item.kind === "app" ? t2("App update") : item.kind === "game" ? t2("Game update") : t2("News"),
    }));
  }, [fixture, news, changelogs, games, locale, t2]);
  useEffect(() => {
    if (!openFirst || autoOpened.current || !items2[0]) return;
    autoOpened.current = true;
    setOpen(items2[0]);
  }, [openFirst, items2]);
  if (items2.length === 0) return null;
  return (
    <section className="qent-news" aria-label={t2("What’s new")}>
      <span className="qent-news-cap">
        <i />
        {t2("What’s new")}
      </span>
      <span className="qent-nsep" aria-hidden="true" />
      {items2.map((item, i) => (
        <button
          key={item.id}
          type="button"
          className={`qent-nrow qent-n${i + 1}`}
          onClick={() => setOpen(item)}
          aria-haspopup="dialog"
        >
          {item.thumb ? <img src={item.thumb} alt="" draggable={false} /> : <QsMark className="qent-appt" />}
          <span className="qent-nrow-tx">
            <b>{item.title}</b>
            <span>
              {item.version ? (
                <em className="qent-tag qsys-num">v{item.version}</em>
              ) : (
                item.kind === "news" && <em className="qent-tag qent-tag--new">{t2("News")}</em>
              )}
              <i>{item.line}</i>
            </span>
          </span>
          <time dateTime={item.date.toISOString()}>{item.when}</time>
        </button>
      ))}
      {open && <ArticleSheet item={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
