import { Copy, Play } from "lucide-react";
import { useState } from "react";

type Block =
  | { kind: "text"; text: string }
  | { kind: "code"; lang: string; code: string };

function parse(source: string): Block[] {
  const re = /```([a-zA-Z0-9]*)\n?([\s\S]*?)```/g;
  const blocks: Block[] = [];
  let last = 0;
  for (const match of source.matchAll(re)) {
    const start = match.index ?? 0;
    if (start > last) blocks.push({ kind: "text", text: source.slice(last, start) });
    blocks.push({ kind: "code", lang: match[1] || "", code: (match[2] || "").replace(/\n$/, "") });
    last = start + match[0].length;
  }
  if (last < source.length) blocks.push({ kind: "text", text: source.slice(last) });
  return blocks.filter((block) => block.kind === "code" || block.text.trim());
}

function Inline({ text }: { text: string }) {
  const bits = text.split(/(`[^`]+`)/g);
  return (
    <>
      {bits.map((bit, i) =>
        bit.startsWith("`") && bit.endsWith("`") && bit.length > 1 ? (
          <code key={i} className="rounded bg-raised px-1 font-mono text-sm text-gold">
            {bit.slice(1, -1)}
          </code>
        ) : (
          <span key={i}>{bit}</span>
        ),
      )}
    </>
  );
}

export function RichText({
  text,
  onRun,
}: {
  text: string;
  onRun?: (code: string, lang: "js" | "html") => void;
}) {
  const [copied, setCopied] = useState<number | null>(null);
  const blocks = parse(text);
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        if (block.kind === "text") {
          return (
            <p key={i} className="whitespace-pre-wrap leading-relaxed">
              <Inline text={block.text.trim()} />
            </p>
          );
        }
        const lang = block.lang.toLowerCase();
        const runnable = lang === "html" || lang === "js" || lang === "javascript" || lang === "";
        const mode: "js" | "html" = lang === "html" ? "html" : "js";
        return (
          <div key={i} className="overflow-hidden rounded-2xl border border-ivory/10 bg-ink">
            <div className="flex items-center gap-2 border-b border-ivory/10 px-3 py-2">
              <span className="font-mono text-xs uppercase tracking-widest text-mist">{lang || "код"}</span>
              <div className="ml-auto flex gap-1">
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full text-mist hover:text-ivory"
                  aria-label="Скопировать код"
                  onClick={() => {
                    void navigator.clipboard?.writeText(block.code);
                    setCopied(i);
                    window.setTimeout(() => setCopied(null), 1200);
                  }}
                >
                  <Copy className="size-4" />
                </button>
                {onRun && runnable ? (
                  <button
                    type="button"
                    className="grid h-9 w-9 place-items-center rounded-full text-gold hover:text-ivory"
                    aria-label="Запустить код"
                    onClick={() => onRun(block.code, mode)}
                  >
                    <Play className="size-4" />
                  </button>
                ) : null}
              </div>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-ivory">
              <code>{block.code}</code>
            </pre>
            {copied === i ? <p className="px-4 pb-3 text-xs text-mist">Скопировано</p> : null}
          </div>
        );
      })}
    </div>
  );
}
