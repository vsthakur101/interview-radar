import { MarkdownAsync } from "react-markdown";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import type { Root } from "mdast";
import { Mermaid } from "./Mermaid";

/** ```mermaid blocks → <mermaid-diagram chart="..."> rendered client-side. */
function remarkMermaid() {
  return (tree: Root) => {
    visit(tree, "code", (node, index, parent) => {
      if (node.lang !== "mermaid" || !parent || index === undefined) return;
      parent.children[index] = {
        type: "paragraph",
        children: [],
        data: { hName: "mermaid-diagram", hProperties: { chart: node.value } },
      };
    });
  };
}

/** Drop HTML comments (question metadata) when rendering raw day files. */
function rehypeDropComments() {
  return (tree: import("hast").Root) => {
    visit(tree, "comment", (_node, index, parent) => {
      if (parent && index !== undefined) {
        parent.children.splice(index, 1);
        return index;
      }
    });
  };
}

const prettyCode = [
  rehypePrettyCode,
  {
    theme: { light: "github-light", dark: "github-dark-dimmed" },
    keepBackground: false,
    defaultLang: { block: "plaintext" },
  },
] as const;

export async function Markdown({
  children,
  raw = false,
  className = "prose",
}: {
  children: string;
  /** allow inline HTML such as <details> (only for our own trusted files) */
  raw?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <MarkdownAsync
        remarkPlugins={[remarkGfm, remarkMermaid]}
        rehypePlugins={[...(raw ? [rehypeRaw, rehypeDropComments] : []), rehypeSlug, prettyCode as never]}
        components={{
          a: ({ href, children, ...rest }) => (
            <a href={href} {...rest} {...(href?.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              {children}
            </a>
          ),
          // @ts-expect-error custom element produced by remarkMermaid
          "mermaid-diagram": ({ chart }: { chart: string }) => <Mermaid chart={chart} />,
        }}
      >
        {children}
      </MarkdownAsync>
    </div>
  );
}

export type Heading = { depth: number; text: string; id: string };

/** Headings for a table of contents, using the same slugs as rehype-slug. */
export async function extractHeadings(md: string, maxDepth = 3): Promise<Heading[]> {
  const { default: GithubSlugger } = await import("github-slugger");
  const slugger = new GithubSlugger();
  const out: Heading[] = [];
  let inFence = false;
  for (const line of md.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (!m || m[1].length > maxDepth) continue;
    const text = m[2].replace(/[`*_]/g, "").replace(/\[(.*?)\]\(.*?\)/g, "$1");
    out.push({ depth: m[1].length, text, id: slugger.slug(text) });
  }
  return out;
}
