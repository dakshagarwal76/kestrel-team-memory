import path from "node:path";
import { loadInbox } from "@/lib/inbox";
import { TeamMemory, type MemoryAnswer } from "@/lib/team-memory";

let base: { docs: ReturnType<typeof TeamMemory.readCorpus>["docs"]; events: ReturnType<typeof TeamMemory.readCorpus>["events"] } | undefined;

export async function withLiveCorpus(dataDir = path.join(process.cwd(), "data")): Promise<TeamMemory> {
  base ??= TeamMemory.readCorpus(dataDir);
  const live = await loadInbox();
  return TeamMemory.fromData([...base.docs, ...live], base.events);
}

export function routePolicy(answer: MemoryAnswer, model: string | null) {
  const names: Record<string, string> = {
    skip: "no_retrieval",
    timeless: "timeless_semantic",
    current: "current_latest",
    historical: "historical_as_of",
    event: "event_window",
    ambiguous: "ambiguous_entity",
    invalid_date: "invalid_date",
  };
  const summaries: Record<string, string> = {
    skip: "General question. The router skipped the wiki and sent the question to the model.",
    timeless: "Company question that does not name a rule or a date. The definition page is retrieved, and the rule names are listed beside it.",
    current: "Company question about the current rule. Latest substantive decision wins. A formatting pass does not.",
    historical: "Dated question. The latest substantive decision that already existed on the as-of date wins.",
    event: "The question names a company event. Search the notes around that date.",
    ambiguous: "More than one system was named, so nothing was retrieved.",
    invalid_date: "The date is not a real calendar day, so nothing was retrieved.",
  };
  const retrieve = !answer.skipped && answer.mode !== "ambiguous" && answer.mode !== "invalid_date";
  return {
    name: names[answer.mode] ?? answer.mode,
    mode: retrieve ? answer.mode : "-",
    retrieve,
    summary: summaries[answer.mode] ?? answer.note,
    entity: answer.entity_id,
    attribute: answer.attribute,
    as_of: answer.mode === "timeless" ? null : answer.as_of,
    documents_considered: answer.retrieval_count,
    reader: answer.skipped ? (model ? `model ${model}` : "model") : answer.chosen_source ? `document ${answer.chosen_source}` : answer.retrieval_count ? "documents" : "document none",
    note: answer.note,
  };
}
