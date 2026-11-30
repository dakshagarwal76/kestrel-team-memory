import { get, put } from "@vercel/blob";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decisionFromMessage, REFERENCE, type Doc } from "@/lib/team-memory";

export type LiveMessage = Doc & { author: string; posted_at: string };

const BLOB_PATH = "inbox.json";

function filePath(): string {
  return path.join(process.cwd(), "data", "inbox.jsonl");
}

export async function loadInbox(): Promise<LiveMessage[]> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const result = await get(BLOB_PATH, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return [];
    const text = await new Response(result.stream).text();
    return text.trim() ? (JSON.parse(text) as LiveMessage[]) : [];
  }
  try {
    return readFileSync(filePath(), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as LiveMessage);
  } catch {
    return [];
  }
}

export async function postMessage(author: string, text: string): Promise<{ message: LiveMessage; sentence: string | null; phrase: string | null }> {
  const name = author.trim().slice(0, 40);
  const body = text.trim().slice(0, 1000);
  if (!name || !body) throw new Error("A name and a message are required.");
  const decision = decisionFromMessage(body);
  const sentence = decision && !body.includes(decision.sentence) ? decision.sentence : decision?.sentence ?? null;
  const stored = sentence && !body.includes(sentence) ? `${body}\n${sentence}` : body;
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "");
  const message: LiveMessage = {
    doc_id: `D-live-${stamp}`,
    entity_id: decision?.entityId ?? "kestrel",
    source_type: "slack",
    title: decision ? `decision: ${decision.entityId} ${decision.phrase}` : "message",
    text: `${name} in #decisions. ${stored}`,
    created_date: REFERENCE,
    last_edited_date: REFERENCE,
    edit_kind: "substantive",
    supersedes: null,
    author: name,
    posted_at: new Date().toISOString(),
  };
  const messages = [...(await loadInbox()), message];
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(BLOB_PATH, JSON.stringify(messages), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
  } else {
    mkdirSync(path.dirname(filePath()), { recursive: true });
    writeFileSync(filePath(), `${messages.map((item) => JSON.stringify(item)).join("\n")}\n`);
  }
  return { message, sentence, phrase: decision?.phrase ?? null };
}
