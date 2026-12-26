import { Fragment, type ReactNode } from "react";

interface Block {
  type: "text" | "bullets" | "numbers";
  lines: string[];
}

function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      open = false;
      continue;
    }
    const item = /^\s*(?:([-*•])|\d+[.)])\s+(.*)$/.exec(line);
    const type = item ? (item[1] ? "bullets" : "numbers") : "text";
    const last = blocks.at(-1);
    const content = item ? item[2]! : line;
    if (last?.type === type && (open || type !== "text")) last.lines.push(content);
    else blocks.push({ type, lines: [content] });
    open = true;
  }
  return blocks;
}

type RenderMarker = (index: number) => ReactNode;

/** Bold and [n] markers. A ** without its partner yet, while streaming, is bold to the end. */
function inline(text: string, renderMarker: () => ReactNode) {
  let bold = false;
  return text.split(/(\*\*|\[\d+\])/).map((part, i) => {
    if (part === "**") {
      bold = !bold;
      return null;
    }
    if (/^\[\d+\]$/.test(part)) return <Fragment key={i}>{renderMarker()}</Fragment>;
    return bold && part ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>;
  });
}

interface AnswerTextProps {
  text: string;
  caret: boolean;
  /** Gets the position of the marker in the text, starting at 0. */
  renderMarker: RenderMarker;
}

/** The small part of Markdown that answers use. Text is never treated as HTML. */
export function AnswerText({ text, caret, renderMarker }: AnswerTextProps) {
  // Hides a marker that is still being typed, such as "[1".
  const blocks = toBlocks(text.replace(/\s*\[[\d,\s]*$/, ""));
  let markers = 0;
  const nextMarker = () => renderMarker(markers++);
  return (
    <div className="mt-0.5 space-y-3 text-[15px]/[25.5px] tracking-[0.01em] wrap-anywhere max-md:text-[15.5px]/[27.25px] max-md:tracking-[0.005em]">
      {blocks.map(({ type, lines }, index) => {
        const end = caret && index === blocks.length - 1 && (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[0.2em] animate-caret rounded-full bg-accent-soft"
          />
        );
        if (type === "text")
          return (
            <p key={index}>
              {lines.map((line, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {inline(line, nextMarker)}
                </Fragment>
              ))}
              {end}
            </p>
          );
        const List = type === "bullets" ? "ul" : "ol";
        return (
          <List
            key={index}
            className={`space-y-1 pl-5 ${type === "bullets" ? "list-disc" : "list-decimal"}`}
          >
            {lines.map((line, i) => (
              <li key={i}>
                {inline(line, nextMarker)}
                {i === lines.length - 1 && end}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

/** For the clipboard: no bold signs and no markers, which mean nothing outside Nexa. */
export const plainText = (text: string) =>
  text.replace(/\*\*/g, "").replace(/[^\S\n]*\[\d+\]/g, "");
