// Markdown of the guide: links to other chapters and to the web go through `onLink`.
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ text, imgSrc, onLink }: { text: string; imgSrc: (src: string) => string | undefined; onLink: (href: string) => void }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault();
                if (href) onLink(href);
              }}
            >
              {children}
            </a>
          ),
          img: ({ src, alt }) => <img src={imgSrc(String(src ?? ""))} alt={alt ?? ""} />,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
