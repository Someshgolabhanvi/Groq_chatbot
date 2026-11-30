
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface Props {
  content: string;
}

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
            const match = /language-(\w+)/.exec(className || "");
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
                    onClick={() => copyCode(code)}
                  >
                    Copy code
                  </button>
                </div>

                <SyntaxHighlighter
                  language={match[1]}
                  style={oneDark}
                  PreTag="div"
                  customStyle={{
                    margin: 0,
                    borderRadius: "0 0 10px 10px",
                    padding: "16px",
                    fontSize: "13px"
                  }}
                >
                  {code}
                </SyntaxHighlighter>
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