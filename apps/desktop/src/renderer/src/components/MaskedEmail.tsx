import { useState } from "react";

const MASK = "•••••";
function maskEmail(email) {
  const at = email.lastIndexOf("@");
  if (at <= 0) return MASK;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const maskedDomain = dot > 0 ? `${domain[0]}${MASK}${domain.slice(dot)}` : MASK;
  return `${local[0]}${MASK}@${maskedDomain}`;
}

export function MaskedEmail({ email, className }) {
  const [revealed, setRevealed] = useState(false);
  const show = () => setRevealed(true);
  const hide = () => setRevealed(false);
  return (
    <button
      type="button"
      className={`masked-email${className ? ` ${className}` : ""}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {revealed ? email : maskEmail(email)}
    </button>
  );
}
