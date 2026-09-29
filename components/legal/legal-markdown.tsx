import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { Link } from "@/lib/i18n/navigation";

/**
 * Renders a policy document from content/legal/*.md. Read at build time —
 * the policy pages are statically prerendered — so editing a file needs a
 * rebuild/redeploy, like companions.json (not live like the persona files).
 *
 * Deliberately a tiny renderer for the Markdown these documents actually
 * use, not a general one: ## / ### headings, paragraphs (two trailing
 * spaces = line break), "- " lists, | tables |, --- dividers, **bold**,
 * *italic*, [links](/path) and bare email addresses (made mailto links).
 * It builds React elements, never raw HTML. See content/legal/README.md.
 */
export function LegalMarkdown({ file }: { file: string }) {
  const source = fs.readFileSync(path.join(process.cwd(), "content/legal", file), "utf8");
  return <>{renderBlocks(source)}</>;
}

function renderBlocks(source: string): ReactNode[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let key = 0;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const parts: ReactNode[] = [];
    paragraph.forEach((line, i) => {
      const hardBreak = line.endsWith("  ");
      parts.push(...renderInline(line.trim(), `${key}-${i}`));
      if (i < paragraph.length - 1) parts.push(hardBreak ? <br key={`br-${key}-${i}`} /> : " ");
    });
    blocks.push(<p key={key++}>{parts}</p>);
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      flushParagraph();
    } else if (trimmed === "---") {
      flushParagraph();
      blocks.push(<hr key={key++} />);
    } else if (trimmed.startsWith("### ")) {
      flushParagraph();
      blocks.push(<h3 key={key++}>{renderInline(trimmed.slice(4), `h${key}`)}</h3>);
    } else if (trimmed.startsWith("## ")) {
      flushParagraph();
      blocks.push(<h2 key={key++}>{renderInline(trimmed.slice(3), `h${key}`)}</h2>);
    } else if (trimmed.startsWith("- ")) {
      flushParagraph();
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      i--;
      blocks.push(
        <ul key={key++}>
          {items.map((item, n) => (
            <li key={n}>{renderInline(item, `li${key}-${n}`)}</li>
          ))}
        </ul>
      );
    } else if (trimmed.startsWith("|")) {
      flushParagraph();
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        // Skip the |---|---| separator row.
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      i--;
      const [head, ...body] = rows;
      blocks.push(
        <div key={key++} className="legal-table">
          <table>
            <thead>
              <tr>
                {head.map((cell, n) => (
                  <th key={n}>{renderInline(cell, `th${key}-${n}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, n) => (
                    <td key={n}>{renderInline(cell, `td${key}-${r}-${n}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else {
      paragraph.push(line);
    }
  }
  flushParagraph();
  return blocks;
}

const INLINE = /(\*\*.+?\*\*|\*[^*\s][^*]*?\*|\[[^\]]+\]\([^)\s]+\)|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const match of text.matchAll(INLINE)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const key = `${keyPrefix}-${n++}`;
    if (token.startsWith("**")) {
      out.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>);
    } else if (token.startsWith("*")) {
      out.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>);
    } else if (token.startsWith("[")) {
      const [, label, href] = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)!;
      out.push(
        href.startsWith("/") ? (
          <Link key={key} href={href}>
            {label}
          </Link>
        ) : /^(tel|mailto):/.test(href) ? (
          <a key={key} href={href}>
            {label}
          </a>
        ) : (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        )
      );
    } else {
      out.push(
        <a key={key} href={`mailto:${token}`}>
          {token}
        </a>
      );
    }
    last = start + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
