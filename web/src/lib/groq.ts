// lib/groq.ts — helper panggil Groq Chat Completions API

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function groqChat(opts: {
  system: string;
  user: string;
  temperature?: number;
  model?: string;
  max_tokens?: number;
}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY belum diset di .env.local");

  const model = opts.model || process.env.GROQ_MODEL || "openai/gpt-oss-120b";

  const body = {
    model,
    temperature: opts.temperature ?? 0.2,
    max_tokens: opts.max_tokens ?? 1024,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    response_format: { type: "json_object" },
  };

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Groq API error ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("Groq mengembalikan response kosong");
  }
  return content;
}

/**
 * Ekstrak JSON dari respons LLM. Toleran terhadap:
 * - output murni JSON
 * - JSON yang dibungkus ```json ... ```
 * - JSON yang diapit teks lain
 */
export function extractJson<T = unknown>(raw: string): T {
  let s = raw.trim();

  // Hapus code fence kalau ada
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  }

  // Coba parse langsung
  try {
    return JSON.parse(s) as T;
  } catch {
    // Cari blok JSON pertama
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start >= 0 && end > start) {
      const candidate = s.slice(start, end + 1);
      try {
        return JSON.parse(candidate) as T;
      } catch {
        /* lanjut */
      }
    }
    throw new Error("Gagal parse JSON dari respons AI");
  }
}