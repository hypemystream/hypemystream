import { useState } from "react";

export const BG_KIND_LABEL_KEYS = {
  gradient: "Gradient",
  solid: "Solid",
  transparent: "Transparent",
};

function Field({ label, children, wide = false }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: wide ? "1 / -1" : undefined }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)" }}>{label}</span>
      {children}
    </div>
  );
}

export function Section({ title, children, columns = "auto", icon, accent = "blue", defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`lg-card ${open ? "" : "lg-card--collapsed"}`}>
      <button
        type="button"
        className="lg-card-header lg-card-header--toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {icon !== undefined && <span className={`lg-card-icon lg-card-icon--${accent}`}>{icon}</span>}
        <span className="lg-card-title">{title}</span>
        <span className="lg-card-chevron" aria-hidden>
          ▾
        </span>
      </button>
      {open && <div className={`lg-card-body ${columns === "single" ? "lg-stack" : "lg-grid"}`}>{children}</div>}
    </section>
  );
}

export const COLOR_SWATCH = {
  width: 30,
  height: 30,
  border: "none",
  background: "transparent",
  padding: 0,
  cursor: "pointer",
};
