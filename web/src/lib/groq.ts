// lib/groq.ts — helper panggil Groq Chat Completions API
// Model chain: admin (120b → 20b), public (20b)

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export type GroqTier = "admin" | "public";

const MODEL_CHAIN: Record<GroqTier, string[]> = {
  admin: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  public: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"],
};

export async function groqChat(opts: {
  system: string;
  user: string;
  temperature?: number;
  model?: string;
  max_tokens?: number;
  tier?: GroqTier;
  retries?: number;
}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY belum diset di .env.local");

  const tier = opts.tier ?? "admin";
  const chain = opts.model
    ? [opts.model, ...MODEL_CHAIN[tier].filter((m) => m !== opts.model)]
    : MODEL_CHAIN[tier];

  let lastError: unknown = null;

  for (const model of chain) {
    const retries = opts.retries ?? 1;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const isReasoning = /gpt-oss|deepseek-r1|qwen3/i.test(model);
        const body: Record<string, unknown> = {
          model,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.max_tokens ?? 1024,
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
          response_format: { type: "json_object" },
        };
        // Reasoning model: pisahkan reasoning dari content biar JSON valid
        if (isReasoning) {
          body.reasoning_format = "parsed";
        }

        const res = await fetch(GROQ_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(body),
        });

        const text = await res.text().catch(() => "");

        if (!res.ok) {
          const isRateLimit = res.status === 429;
          const isJsonFail =
            res.status === 400 &&
            (text.includes("json_validate_failed") ||
              text.includes("Failed to validate JSON"));
          // Rate limit atau JSON gagal → coba retry, lalu model berikutnya
          if ((isRateLimit || isJsonFail) && attempt < retries) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            continue;
          }
          lastError = new Error(
            `Groq API error ${res.status} (${model}): ${text.slice(0, 300)}`
          );
          break; // lanjut model berikutnya
        }

        const data = JSON.parse(text);
        const content = data?.choices?.[0]?.message?.content;
        if (!content || typeof content !== "string") {
          lastError = new Error(`Groq response kosong (${model})`);
          break;
        }
        return content;
      } catch (e) {
        lastError = e;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Groq gagal di semua model");
}

/**
 * Ekstrak JSON dari respons LLM. Toleran terhadap:
 * - output murni JSON
 * - JSON yang dibungkus ```json ... ```
 * - JSON yang diapit teks lain
 */
export function extractJson<T = unknown>(raw: string): T {
  let s = raw.trim();

  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  }

  try {
    return JSON.parse(s) as T;
  } catch {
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