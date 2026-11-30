import { NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { withLiveCorpus } from "@/lib/corpus";
import { phraseFor } from "@/lib/team-memory";

export const runtime = "nodejs";

const GROUP_LABEL: Record<string, string> = {
  service: "Services",
  process: "Processes",
  policy: "Policies and tools",
};

type Entity = { entity_id: string; group: string; attributes: { attribute: string }[] };

export async function GET() {
  const memory = await withLiveCorpus();
  const ground = JSON.parse(readFileSync(path.join(process.cwd(), "data", "ground_truth.json"), "utf8")) as { entities: Entity[] };
  const groups = ["service", "process", "policy"].map((group) => ({
    label: GROUP_LABEL[group],
    systems: ground.entities.filter((entity) => entity.group === group).map((entity) => ({
      id: entity.entity_id,
      rules: entity.attributes.map((item) => {
        const phrase = phraseFor(item.attribute);
        const answer = memory.ask(`What is the ${phrase} for ${entity.entity_id} now?`);
        return { label: phrase, value: answer.answer || "no record", source: answer.chosen_source };
      }),
    })),
  }));
  return NextResponse.json({ as_of: "2026-11-30", groups });
}
