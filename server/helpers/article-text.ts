const htmlEntities = new Map([
  ['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"], ['nbsp', ' '],
  ['mdash', '—'], ['ndash', '–'], ['rsquo', '’'], ['lsquo', '‘'], ['ldquo', '“'], ['rdquo', '”'],
]);

/**
 * Turn a trusted feed or reviewed article's HTML fragment into readable text.
 *
 * @param html The HTML inside a feed body or a publisher's article section.
 * @returns Text with tags removed and common HTML character codes decoded.
 */
export function articleText(html: string) {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:p|div|li|br|h[1-6])\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
      if (!code.startsWith('#')) return htmlEntities.get(code.toLowerCase()) ?? match;
      const number = Number(code.replace(/^#x/i, '0x').replace(/^#/, ''));
      return number <= 0x10ffff ? String.fromCodePoint(number) : match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}
