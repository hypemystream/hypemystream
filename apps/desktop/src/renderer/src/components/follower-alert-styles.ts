export const FOLLOWER_ALERT_FONTS = [
  {
    key: "system",
    label: "System default",
    css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    googleFontSpec: null,
  },
  { key: "inter", label: "Inter", css: '"Inter", sans-serif', googleFontSpec: "Inter:wght@400;700" },
  { key: "poppins", label: "Poppins", css: '"Poppins", sans-serif', googleFontSpec: "Poppins:wght@400;700" },
  {
    key: "montserrat",
    label: "Montserrat",
    css: '"Montserrat", sans-serif',
    googleFontSpec: "Montserrat:wght@400;700",
  },
  { key: "oswald", label: "Oswald", css: '"Oswald", sans-serif', googleFontSpec: "Oswald:wght@400;700" },
  { key: "bebas", label: "Bebas Neue", css: '"Bebas Neue", sans-serif', googleFontSpec: "Bebas+Neue" },
  { key: "anton", label: "Anton", css: '"Anton", sans-serif', googleFontSpec: "Anton" },
  { key: "bungee", label: "Bungee", css: '"Bungee", sans-serif', googleFontSpec: "Bungee" },
  { key: "righteous", label: "Righteous", css: '"Righteous", sans-serif', googleFontSpec: "Righteous" },
  { key: "orbitron", label: "Orbitron", css: '"Orbitron", sans-serif', googleFontSpec: "Orbitron:wght@400;700" },
  {
    key: "press-start",
    label: "Press Start 2P",
    css: '"Press Start 2P", monospace',
    googleFontSpec: "Press+Start+2P",
  },
  { key: "bangers", label: "Bangers", css: '"Bangers", cursive', googleFontSpec: "Bangers" },
  {
    key: "permanent-marker",
    label: "Permanent Marker",
    css: '"Permanent Marker", cursive',
    googleFontSpec: "Permanent+Marker",
  },
  { key: "pacifico", label: "Pacifico", css: '"Pacifico", cursive', googleFontSpec: "Pacifico" },
  { key: "lobster", label: "Lobster", css: '"Lobster", cursive', googleFontSpec: "Lobster" },
  { key: "impact", label: "Impact", css: 'Impact, "Arial Narrow Bold", sans-serif', googleFontSpec: null },
];

FOLLOWER_ALERT_FONTS.map((f) => f.key);
const FONT_LABEL_KEYS = {
  system: "System default",
};

export function getFontLabel(font, t) {
  const labelKey = FONT_LABEL_KEYS[font.key];
  return labelKey === undefined ? font.label : t(labelKey);
}

export function getFontCss(key) {
  return (FOLLOWER_ALERT_FONTS.find((f) => f.key === key) ?? FOLLOWER_ALERT_FONTS[0]).css;
}

FOLLOWER_ALERT_FONTS.map((f) => f.googleFontSpec).filter((s) => s !== null);
