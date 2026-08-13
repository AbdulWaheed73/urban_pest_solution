import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders post markdown. Uses react-markdown rather than @next/mdx: MDX would
 * couple content to next.config, and Turbopack (the default builder in v16)
 * can't pass non-serializable remark/rehype plugin options across the Rust
 * boundary. Plain markdown also means a draft can never execute code.
 */
export function BlogContent({ content }: { content: string }) {
  return (
    <div className="prose prose-slate max-w-none prose-headings:scroll-mt-28 prose-headings:font-bold prose-headings:text-charcoal prose-p:text-slate-mid prose-p:leading-relaxed prose-li:text-slate-mid prose-strong:text-charcoal prose-a:text-forest prose-a:no-underline hover:prose-a:underline prose-img:rounded-xl">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
