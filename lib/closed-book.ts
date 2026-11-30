/** General questions skip the wiki and go straight to a model. */

import { resolveModel } from "@/lib/models";

type ChatResponse = {
  choices?: { message?: { content?: string } }[];
};

export async function answerClosedBook(question: string, modelId?: string | null): Promise<{ text: string; model: string | null }> {
  const choice = resolveModel(modelId);
  const grok = choice.provider === "grok";
  const keys = (grok ? [process.env.GROK_API_KEY, process.env.GROK_API_KEY_2] : [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2])
    .map((key) => key?.trim())
    .filter((key): key is string => Boolean(key));
  const base = (grok ? process.env.GROK_BASE_URL || "https://grok.claude.gg/v1" : process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const shown = choice.label === "Cursor" ? "Cursor" : choice.model;
  if (!keys.length) return { text: "No language model key is configured.", model: shown };

  let last = "The model could not answer.";
  for (const key of keys) {
    try {
      const response = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: choice.model,
          temperature: 0.2,
          max_tokens: 400,
          messages: [
            {
              role: "system",
              content: "Answer the question directly in plain prose. Do not mention retrieval, wikis, or company documents.",
            },
            { role: "user", content: question },
          ],
        }),
      });
      if (!response.ok) {
        last = `The model request failed (${response.status}).`;
        continue;
      }
      const data = (await response.json()) as ChatResponse;
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return { text, model: shown };
    } catch {
      last = "The model could not be reached.";
    }
  }
  return { text: last, model: shown };
}
