import fetch from 'cross-fetch';
import { GEMINI_API_KEY, GEMINI_MODEL } from '@env';

export type WordSuggestion = {
  word: string;
  definition?: string;
  example?: string;
};

const MODEL = GEMINI_MODEL || 'models/gemini-1.5-flash';
const API_URL = `https://generativelanguage.googleapis.com/v1/${MODEL}:generateContent`;

export async function translateWord(word: string): Promise<string> {
  const body = {
    contents: [
      {
        parts: [
          {
            text: `Translate the English word "${word}" into natural German for journaling.`,
          },
        ],
      },
    ],
  };

  const res = await fetch(`${API_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return (
    data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No result'
  );
}

export async function getWordSuggestions(query: string): Promise<WordSuggestion[]> {
  const prompt = `You are helping with German vocabulary for journaling. For the English query "${query}", return 3-6 concise German suggestions as JSON ONLY, no extra text, using this exact schema: [{"word":"<german_word>","definition":"<english meaning>","example":"<short german example>"}]. Keep words short; avoid duplicates.`;

  const body = {
    contents: [
      {
        parts: [
          {
            text: prompt,
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.7 },
  } as any;

  const res = await fetch(`${API_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  // Try parse JSON block
  try {
    const jsonStart = text.indexOf('[');
    const jsonEnd = text.lastIndexOf(']');
    const slice = jsonStart >= 0 && jsonEnd >= 0 ? text.slice(jsonStart, jsonEnd + 1) : text;
    const parsed = JSON.parse(slice);
    if (Array.isArray(parsed)) {
      return parsed
        .map((x) => ({ word: String(x.word || '').trim(), definition: x.definition ? String(x.definition) : undefined, example: x.example ? String(x.example) : undefined }))
        .filter((x) => x.word.length > 0);
    }
  } catch {}

  // Fallback: extract first bold or first word from free text
  const match = text.match(/\*\*(.+?)\*\*/); // **word**
  if (match) {
    return [{ word: match[1] }];
  }
  const simple = text.split(/\s|\n|\r/).find((w: string) => /[A-Za-zÄÖÜäöüß]/.test(w));
  return simple ? [{ word: simple }] : [];
}
