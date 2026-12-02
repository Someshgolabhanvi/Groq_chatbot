import { lazy, Suspense } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Props {
  content: string;
}

const LazyCodeBlockRenderer = lazy(
  () => import("./CodeBlockRenderer")
);

function MarkdownRenderer({ content }: Props) {
  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch (error) {
      console.error("Failed to copy code:", error);
    }
  };

  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return (
              <div className="code-block-wrapper">
                {children}
              </div>
            );
          },

          code({ className, children, ...props }) {
            const match = /language-([\w-]+)/.exec(className || "");
            const code = String(children).replace(/\n$/, "");

            if (!match) {
              return (
                <code className="inline-code" {...props}>
                  {children}
                </code>
              );
            }

            return (
              <>
                <div className="code-block-header">
                  <span>{match[1]}</span>

                  <button
                    type="button"
                    className="copy-code-button"
                    onClick={() => void copyCode(code)}
                  >
                    Copy code
                  </button>
                </div>

                <Suspense
                  fallback={
                    <pre className="inline-code">
                      <code>{code}</code>
                    </pre>
                  }
                >
                  <LazyCodeBlockRenderer
                    language={match[1]}
                    code={code}
                  />
                </Suspense>
              </>
            );
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownRenderer;