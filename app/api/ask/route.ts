import { NextResponse } from "next/server";
import path from "node:path";
import { answerClosedBook } from "@/lib/closed-book";
import { TeamMemory } from "@/lib/team-memory";

export const runtime = "nodejs";

let memory: TeamMemory | undefined;

function engine(): TeamMemory {
  memory ??= TeamMemory.fromDir(path.join(process.cwd(), "data"));
  return memory;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { question?: string } | null;
  const question = (body?.question ?? "").slice(0, 500);
  const answer = engine().ask(question);
  let model: string | null = null;
  if (answer.skipped && question.trim()) {
    const direct = await answerClosedBook(question);
    answer.text = direct.text;
    answer.answer = direct.text;
    model = direct.model;
  }
  return NextResponse.json({
    ...answer,
    chosen_title: engine().titleFor(answer.chosen_doc_id),
    flagged_older: answer.flagged_older.map((item) => ({
      ...item,
      title: engine().titleFor(item.doc_id),
    })),
    policy: routePolicy(answer, model),
  });
}

function routePolicy(answer: { skipped: boolean; mode: string; entity_id: string | null; attribute: string | null; as_of: string | null; retrieval_count: number; note: string; chosen_source: string | null }, model: string | null) {
  const names: Record<string, string> = {
    skip: "no_retrieval",
    current: "current_latest",
    historical: "historical_as_of",
    event: "event_window",
    ambiguous: "ambiguous_entity",
    invalid_date: "invalid_date",
  };
  const summaries: Record<string, string> = {
    skip: "General question. The router skipped the wiki and sent the question to the model.",
    current: "Company question about the current rule. Latest substantive decision wins. A formatting pass does not.",
    historical: "Dated question. The latest substantive decision that already existed on the as-of date wins.",
    event: "The question names a company event. Search the notes around that date.",
    ambiguous: "More than one system was named, so nothing was retrieved.",
    invalid_date: "The date is not a real calendar day, so nothing was retrieved.",
  };
  return {
    name: names[answer.mode] ?? answer.mode,
    retrieve: !answer.skipped && answer.mode !== "ambiguous" && answer.mode !== "invalid_date",
    summary: summaries[answer.mode] ?? answer.note,
    entity: answer.entity_id,
    attribute: answer.attribute,
    as_of: answer.as_of,
    documents_considered: answer.retrieval_count,
    reader: answer.skipped ? (model ? `model ${model}` : "model") : `document ${answer.chosen_source ?? "none"}`,
    note: answer.note,
  };
}
