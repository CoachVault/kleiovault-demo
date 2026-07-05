export function chunkText(text: string, maxChars = 1200, overlap = 150): string[] {
  const cleaned = text
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    const end = Math.min(start + maxChars, cleaned.length);
    let slice = cleaned.slice(start, end);

    const lastParagraphBreak = slice.lastIndexOf("\n\n");
    if (lastParagraphBreak > 300 && end < cleaned.length) {
      slice = slice.slice(0, lastParagraphBreak);
    }

    const trimmed = slice.trim();
    if (trimmed.length > 0) {
      chunks.push(trimmed);
    }

    start += Math.max(slice.length - overlap, 1);
  }

  return chunks;
}
