// The date alone decides the quote, so restarts can't cause repeats. The list starts over after the last one.
// Add new quotes to the END of quotes.json.
const FIRST_DAY = Date.UTC(2026, 11, 26);

export function quoteFor(date, quotes) {
  const [y, m, d] = date.split("-").map(Number);
  const quote = quotes[(((Date.UTC(y, m - 1, d) - FIRST_DAY) / 86_400_000) % quotes.length + quotes.length) % quotes.length];
  return quote ? { text: quote.text, who: `${quote.who}, ${quote.company}` } : null;
}
