import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { documents } from "./questions";

// Turns the Markdown in fixtures/ into the PDFs beside it. "---" starts a new page.

const WIDTH = 595;
const HEIGHT = 842;
const MARGIN = 72;
const styles = {
  title: { size: 20, line: 26, before: 0, bold: true },
  heading: { size: 13, line: 18, before: 14, bold: true },
  text: { size: 11, line: 16.5, before: 5, bold: false },
};

function wrap(text: string, font: PDFFont, size: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && font.widthOfTextAtSize(longer, size) <= WIDTH - 2 * MARGIN)
      lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

for (const name of Object.values(documents)) {
  const source = new URL(`fixtures/${name.replace(".pdf", ".md")}`, import.meta.url);
  const pages = (await readFile(source, "utf8")).replaceAll("\r\n", "\n").split("\n---\n");
  const pdf = await PDFDocument.create();
  // The same input always gives the same file.
  pdf.setCreationDate(new Date("2026-01-01T00:00:00Z"));
  pdf.setModificationDate(new Date("2026-01-01T00:00:00Z"));
  pdf.setTitle(name.replace(".pdf", "").replaceAll("_", " "));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const [index, content] of pages.entries()) {
    const page = pdf.addPage([WIDTH, HEIGHT]);
    let y = HEIGHT - MARGIN;
    for (const raw of content.split("\n").filter(Boolean)) {
      const style = raw.startsWith("# ")
        ? styles.title
        : raw.startsWith("## ")
          ? styles.heading
          : styles.text;
      const font = style.bold ? bold : regular;
      y -= style.before;
      for (const line of wrap(raw.replace(/^#+ /, ""), font, style.size)) {
        y -= style.line;
        if (y < MARGIN) throw new Error(`Page ${index + 1} of ${name} is too long`);
        page.drawText(line, { x: MARGIN, y, size: style.size, font, color: rgb(0.08, 0.1, 0.2) });
      }
    }
    page.drawText(String(index + 1), { x: WIDTH / 2, y: 40, size: 9, font: regular });
  }
  await writeFile(new URL(`fixtures/${name}`, import.meta.url), await pdf.save());
  console.log(`${name}: ${pages.length} pages`);
}
