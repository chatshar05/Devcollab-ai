function chunkCode(content, chunkSize = 80, overlap = 10) {
  const lines = content.split("\n");
  const chunks = [];

  let start = 0;

  while (start < lines.length) {
    const end = Math.min(start + chunkSize, lines.length);

    const text = lines.slice(start, end).join("\n").trim();

    if (text) {
      chunks.push({
        content: text,
        startLine: start + 1,
        endLine: end,
      });
    }

    if (end >= lines.length) break;

    start = end - overlap;
  }

  return chunks;
}

module.exports = { chunkCode };
