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
  if (answer.skipped && question.trim()) {
    const direct = await answerClosedBook(question);
    answer.text = direct;
    answer.answer = direct;
  }
  return NextResponse.json({
    ...answer,
    chosen_title: engine().titleFor(answer.chosen_doc_id),
    flagged_older: answer.flagged_older.map((item) => ({
      ...item,
      title: engine().titleFor(item.doc_id),
    })),
  });
}
