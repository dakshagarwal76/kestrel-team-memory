import { NextResponse } from "next/server";
import path from "node:path";
import { loadInbox, postMessage } from "@/lib/inbox";
import { routePolicy, withLiveCorpus } from "@/lib/corpus";

export const runtime = "nodejs";

export async function GET() {
  const messages = await loadInbox();
  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { author?: string; text?: string } | null;
  try {
    const posted = await postMessage(body?.author ?? "", body?.text ?? "");
    const memory = await withLiveCorpus(path.join(process.cwd(), "data"));
    const current = posted.sentence && posted.phrase
      ? memory.ask(`What is the ${posted.phrase} for ${posted.message.entity_id} now?`)
      : null;
    return NextResponse.json({
      message: posted.message,
      sentence: posted.sentence,
      current: current ? { ...current, policy: routePolicy(current, null) } : null,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Could not post.";
    return NextResponse.json({ error: detail }, { status: 400 });
  }
}
