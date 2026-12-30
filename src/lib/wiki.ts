/** Kurzer Ausschnitt rund um den ersten Treffer (oder der Textanfang) für Listen und Suche */
export function excerpt(text: string, query?: string, length = 140) {
  const flat = text.replace(/\s+/g, " ").trim();
  const hit = query ? flat.toLowerCase().indexOf(query.toLowerCase()) : -1;
  const start = hit > length / 2 ? hit - Math.floor(length / 3) : 0;
  const part = flat.slice(start, start + length).trim();
  return `${start > 0 ? "… " : ""}${part}${start + length < flat.length ? " …" : ""}`;
}

/** Eingabe als wörtlichen Suchtext für ILIKE maskieren */
export function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
