import { toast } from "sonner";

export const QL_TOAST_MS = { error: 8000, warning: 8000, success: 5000, info: 5000 };
function show(kind, title, { description, action, id: id2 } = {}) {
  const ms2 = QL_TOAST_MS[kind];
  return toast[kind](title, {
    id: id2,
    description,
    action,
    duration: ms2,
    style: { "--qlt-ms": `${ms2}ms` },
  });
}

export const notify = {
  error: (title, options) => show("error", title, options),
  warning: (title, options) => show("warning", title, options),
  success: (title, options) => show("success", title, options),
  info: (title, options) => show("info", title, options),
};
