export type ModelChoice = {
  id: string;
  label: string;
  provider: "grok" | "groq";
  model: string;
};

const GROQ_EXTRA = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile"];

export function modelChoices(): ModelChoice[] {
  const groqModel = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
  const grokReady = Boolean(process.env.GROK_API_KEY?.trim());
  const grokModels = split(process.env.GROK_MODELS || "composer,grok-4.7-medium");
  const choices: ModelChoice[] = [
    grokReady
      ? { id: "cursor", label: "Cursor", provider: "grok", model: grokModels[0] || "composer" }
      : { id: "cursor", label: "Cursor", provider: "groq", model: groqModel },
  ];
  if (grokReady) {
    for (const model of grokModels.slice(1)) choices.push({ id: `grok:${model}`, label: model, provider: "grok", model });
  }
  const groqModels = unique([...split(process.env.GROQ_MODELS), groqModel, ...GROQ_EXTRA]);
  for (const model of groqModels) {
    if (!grokReady && model === groqModel) continue;
    choices.push({ id: `groq:${model}`, label: model.split("/").pop() || model, provider: "groq", model });
  }
  return choices;
}

export function resolveModel(id: string | null | undefined): ModelChoice {
  const choices = modelChoices();
  return choices.find((choice) => choice.id === id) ?? choices[0];
}

function split(value: string | undefined): string[] {
  return unique((value ?? "").split(",").map((item) => item.trim()).filter(Boolean));
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}
