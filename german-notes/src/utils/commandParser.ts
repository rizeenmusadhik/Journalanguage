export function parseCommand(text: string): string | null {
  if (!text) return null;
  const match = text.match(/\/word\s+([^\n\r]+)/i);
  return match ? match[1].trim() : null;
}
