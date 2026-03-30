/**
 * HTML cleanup: remove empty headings, malformed tags, normalize structure.
 */

export function cleanupHtml(html: string): string {
  let result = html;

  result = removeEmptyHeadings(result);
  result = fixMalformedRepeatedHeadings(result);
  result = removeEmptyNodes(result);
  result = normalizeHeadingListStructure(result);

  return result;
}

function removeEmptyHeadings(html: string): string {
  return html.replace(/<h[1-6][^>]*>\s*<\/h[1-6]>/gi, "");
}

function fixMalformedRepeatedHeadings(html: string): string {
  let result = html;
  for (let i = 0; i < 3; i++) {
    result = result.replace(/<(h[1-6])[^>]*>\s*<\1[^>]*>/gi, "<$1>");
  }
  return result;
}

function removeEmptyNodes(html: string): string {
  let result = html;
  result = result.replace(/<p>\s*<\/p>/gi, "");
  result = result.replace(/<li>\s*<\/li>/gi, "");
  result = result.replace(/<td>\s*<\/td>/gi, "<td></td>");
  result = result.replace(/<div[^>]*>\s*<\/div>/gi, "");
  result = result.replace(/\n\s*\n\s*\n/g, "\n\n");
  return result;
}

function normalizeHeadingListStructure(html: string): string {
  return html.replace(/<\/(ul|ol)>\s*<\1\b/gi, "</$1><$1");
}
