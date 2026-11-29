function Svg({ children }) {
  return (
    <svg className="lkq-i" viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

export function ChevronLeftIcon() {
  return (
    <Svg>
      <path d="M15 5l-7 7 7 7" />
    </Svg>
  );
}

export function CheckIcon() {
  return (
    <Svg>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

export function RefreshIcon() {
  return (
    <Svg>
      <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
      <path d="M20 20v-4h-4" />
    </Svg>
  );
}

export function PlayIcon() {
  return (
    <Svg>
      <path d="M8 5.5v13l10.5-6.5z" />
    </Svg>
  );
}
