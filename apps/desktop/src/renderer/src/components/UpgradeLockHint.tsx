import { useLockCopy } from "./lock-copy";

export function UpgradeLockHint({ title: customTitle } = {}) {
  const copy = useLockCopy();
  const title = customTitle ?? copy.overLimit;
  const label2 = copy.unlock;
  if (!copy.onUpgrade) {
    return (
      <span className="mapping-lock-hint" title={title}>
        {label2}
      </span>
    );
  }
  return (
    <button type="button" className="mapping-lock-hint" title={title} onClick={copy.onUpgrade}>
      {label2}
    </button>
  );
}
