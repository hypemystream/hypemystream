import { lazy, Suspense } from "react";

const LazyMarkdown = lazy(async () => {
  const [{ default: ReactMarkdown }, { default: remarkGfm }] = await Promise.all([
    import("react-markdown"),
    import("remark-gfm"),
  ]);
  return {
    default: ({ children }) => (
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
        {children}
      </ReactMarkdown>
    ),
  };
});

export function Markdown({ children, fallback = null }) {
  return (
    <Suspense fallback={fallback}>
      <LazyMarkdown>{children}</LazyMarkdown>
    </Suspense>
  );
}
