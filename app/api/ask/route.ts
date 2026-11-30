import { NextResponse } from "next/server";
import { answerClosedBook } from "@/lib/closed-book";
import { routePolicy, withLiveCorpus } from "@/lib/corpus";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { question?: string; model?: string } | null;
  const question = (body?.question ?? "").slice(0, 500);
  const memory = await withLiveCorpus();
  const answer = memory.ask(question);
  let model: string | null = null;
  if (answer.skipped && question.trim()) {
    const direct = await answerClosedBook(question, body?.model);
    answer.text = direct.text;
    answer.answer = direct.text;
    model = direct.model;
  }
  return NextResponse.json({
    ...answer,
    chosen_title: memory.titleFor(answer.chosen_doc_id),
    followed: answer.followed.map((part) => ({ ...part, title: memory.titleFor(part.doc_id) })),
    flagged_older: answer.flagged_older.map((item) => ({
      ...item,
      title: memory.titleFor(item.doc_id),
    })),
    policy: routePolicy(answer, model),
  });
}
