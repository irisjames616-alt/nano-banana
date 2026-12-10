import type { ReactNode } from "react";

/* Copy from content/*.json carries small inline markup — markdown links,
 * **bold** — that must land in the DOM as real elements, never as literal
 * text. One renderer for every page. */

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, j) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={j} href={link[2]}>{link[1]}</a>;
    const strong = part.match(/^\*\*([^*]+)\*\*$/);
    if (strong) return <strong key={j}>{strong[1]}</strong>;
    const em = part.match(/^\*([^*]+)\*$/);
    if (em) return <em key={j}>{em[1]}</em>;
    return part;
  });
}

/** One block of copy: a single <p> when the text is one paragraph, one <p>
 * per paragraph when it carries blank lines. `tag` renders a single block
 * as a heading (h2/h3) with the same inline markup. */
export function CopyBody({
  text,
  tag,
  className,
}: {
  text: string;
  tag?: "h2" | "h3" | "h4" | "p";
  className?: string;
}) {
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 0);
  const Tag = tag ?? "p";
  if (paragraphs.length === 1) {
    return <Tag className={className}>{inline(paragraphs[0])}</Tag>;
  }
  return (
    <>
      {paragraphs.map((para, i) => (
        <Tag key={i} className={className}>
          {inline(para)}
        </Tag>
      ))}
    </>
  );
}
