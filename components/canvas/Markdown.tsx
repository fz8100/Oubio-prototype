"use client";

import React from "react";

/**
 * Minimal, safe Markdown renderer for agent narrative text.
 *
 * Supports headings (#/##/###), bold (`**`), italic (`*`/`_`), inline code
 * (`` ` ``), unordered/ordered lists, and GFM tables. It never interprets raw
 * HTML — every node is built from parsed tokens, so model prose cannot inject
 * markup. Anything it doesn't recognise renders as plain text.
 */

const INLINE_TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_)/g;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let token: RegExpExecArray | null;
  let i = 0;
  INLINE_TOKEN.lastIndex = 0;
  while ((token = INLINE_TOKEN.exec(text)) !== null) {
    if (token.index > lastIndex) nodes.push(text.slice(lastIndex, token.index));
    const raw = token[0] ?? "";
    const key = `${keyPrefix}-${i}`;
    if (raw.startsWith("**")) {
      nodes.push(<strong key={key}>{raw.slice(2, -2)}</strong>);
    } else if (raw.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-surface-subtle px-1 py-0.5 text-[0.85em]">
          {raw.slice(1, -1)}
        </code>,
      );
    } else {
      nodes.push(<em key={key}>{raw.slice(1, -1)}</em>);
    }
    lastIndex = token.index + raw.length;
    i++;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

const TABLE_ROW = /^\s*\|.*\|\s*$/;

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:|-]+\|?$/.test(trimmed) && trimmed.includes("-");
}

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

export function Markdown({ text }: { text: string }): React.ReactElement {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const at = (idx: number): string => lines[idx] ?? "";
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  const isTableStart = (idx: number): boolean =>
    TABLE_ROW.test(at(idx)) && idx + 1 < lines.length && isTableSeparator(at(idx + 1));

  while (i < lines.length) {
    const line = at(i);

    if (line.trim() === "") {
      i++;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const level = (heading[1] ?? "").length;
      const cls =
        level === 1
          ? "text-lg font-semibold"
          : level === 2
            ? "text-base font-semibold"
            : "text-sm font-semibold";
      blocks.push(
        <p key={key++} className={cls}>
          {renderInline(heading[2] ?? "", `h${key}`)}
        </p>,
      );
      i++;
      continue;
    }

    // GFM table: header row + separator row + body rows.
    if (isTableStart(i)) {
      const header = splitCells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && TABLE_ROW.test(at(i))) {
        rows.push(splitCells(at(i)));
        i++;
      }
      blocks.push(
        <div key={key++} className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {header.map((cell, c) => (
                  <th key={c} className="border-b border-border px-2 py-1 text-left font-medium">
                    {renderInline(cell, `th${key}-${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="border-b border-border/50 px-2 py-1">
                      {renderInline(cell, `td${key}-${r}-${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list.
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(at(i))) {
        items.push(at(i).replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="list-disc space-y-1 pl-5">
          {items.map((item, n) => (
            <li key={n}>{renderInline(item, `ul${key}-${n}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list.
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(at(i))) {
        items.push(at(i).replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className="list-decimal space-y-1 pl-5">
          {items.map((item, n) => (
            <li key={n}>{renderInline(item, `ol${key}-${n}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph: consecutive non-blank, non-structural lines.
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      at(i).trim() !== "" &&
      !/^(#{1,3})\s+/.test(at(i)) &&
      !/^\s*[-*]\s+/.test(at(i)) &&
      !/^\s*\d+\.\s+/.test(at(i)) &&
      !isTableStart(i)
    ) {
      paragraph.push(at(i));
      i++;
    }
    blocks.push(
      <p key={key++} className="whitespace-pre-wrap">
        {renderInline(paragraph.join("\n"), `p${key}`)}
      </p>,
    );
  }

  return <div className="space-y-2">{blocks}</div>;
}
