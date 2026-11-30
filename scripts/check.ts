import { readFileSync } from "node:fs";
import path from "node:path";
import { decisionFromMessage, TeamMemory, type MemoryAnswer } from "../lib/team-memory";

type Row = {
  question: string;
  skipped: boolean;
  mode: string;
  answer: string;
  entity_id: string | null;
  attribute: string | null;
  as_of: string | null;
  chosen_doc_id: string | null;
  chosen_edited: string | null;
  chosen_source: string | null;
  note: string;
  text: string;
  flagged: { doc_id: string; value: string; edited: string; reason: string }[];
};

const parsed = decisionFromMessage("set the deploy window for payments-api to Friday 10:00-12:00 IST");
if (parsed?.sentence !== "The deploy window for payments-api is Friday 10:00-12:00 IST.") {
  console.error("message parser failed", parsed);
  process.exit(1);
}
const approval = decisionFromMessage("who approves expense reimbursement is manager under 9000 else nisha");
if (approval?.value !== "manager under 9000 else nisha") {
  console.error("approval parser failed", approval);
  process.exit(1);
}

const dataDir = path.join(process.cwd(), "data");
const corpus = TeamMemory.readCorpus(dataDir);
const withLive = TeamMemory.fromData(
  [
    ...corpus.docs,
    {
      doc_id: "D-live-test",
      entity_id: "payments-api",
      source_type: "slack",
      title: "decision: payments-api deploy window",
      text: "The deploy window for payments-api is Friday 10:00-12:00 IST.",
      created_date: "2026-11-30",
      last_edited_date: "2026-11-30",
      edit_kind: "substantive",
    },
  ],
  corpus.events,
);
const shifted = withLive.ask("What is the deploy window for payments-api now?");
if (shifted.answer !== "Friday 10:00-12:00 IST" || shifted.chosen_doc_id !== "D-live-test") {
  console.error("a new slack decision did not become current", shifted.answer, shifted.chosen_doc_id);
  process.exit(1);
}

const memory = TeamMemory.fromDir(dataDir);
const undated = memory.ask("What is the deploy window for payments-api?");
if (undated.skipped || undated.mode !== "current" || undated.answer !== "Monday 09:00-11:00 IST") {
  console.error("an undated rule question was not current", undated.mode, undated.answer, undated.skipped);
  process.exit(1);
}
const docs = readFileSync(path.join(dataDir, "documents.jsonl"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as { doc_id: string; entity_id: string; title: string; text: string });
const deploy = memory.ask("What is the deploy window for payments-api?");
const sla = memory.ask("What is the SLA target for payments-api?");
const paymentsDefinition = docs.find((doc) => doc.entity_id === "payments-api" && doc.title === "what payments-api is");
const timeless = memory.ask("What is payments-api?");
if (
  !paymentsDefinition || timeless.skipped || timeless.mode !== "timeless" || timeless.attribute !== null || timeless.retrieval_count < 1 ||
  timeless.chosen_doc_id !== paymentsDefinition.doc_id || !timeless.text.includes("payments-api is ") ||
  timeless.text.includes(deploy.answer) || timeless.text.includes(sla.answer) ||
  !/deploy window/i.test(timeless.text) || !/SLA target/i.test(timeless.text)
) {
  console.error("a company question with no rule did not use the definition page", timeless.mode, timeless.chosen_doc_id, timeless.text);
  process.exit(1);
}
const tool = memory.ask("What is the primary tool for password-manager?");
const retention = memory.ask("What is the retention period for password-manager?");
const passwordDefinition = docs.find((doc) => doc.entity_id === "password-manager" && doc.title === "what password-manager is");
const aboutPasswords = memory.ask("What is password-manager?");
if (
  !passwordDefinition || aboutPasswords.mode !== "timeless" || aboutPasswords.skipped || aboutPasswords.chosen_doc_id !== passwordDefinition.doc_id ||
  !aboutPasswords.text.includes("password-manager is ") ||
  aboutPasswords.text.includes(tool.answer) || aboutPasswords.text.includes(retention.answer) ||
  !/primary tool/i.test(aboutPasswords.text) || !/retention period/i.test(aboutPasswords.text)
) {
  console.error("password-manager timeless answer did not use the definition page", aboutPasswords.text);
  process.exit(1);
}
const namedPassword = memory.ask("What is the primary tool for password-manager?");
const paraphrasedPassword = memory.ask("what is the primary tool for password management?");
if (
  paraphrasedPassword.entity_id !== "password-manager" ||
  paraphrasedPassword.attribute !== "primary_tool" ||
  paraphrasedPassword.answer !== namedPassword.answer ||
  paraphrasedPassword.chosen_doc_id !== namedPassword.chosen_doc_id
) {
  console.error("password management did not use the password-manager page", paraphrasedPassword.answer, paraphrasedPassword.chosen_doc_id);
  process.exit(1);
}
const spelled = memory.ask("What is the deploy window for payments-api on 8 February 2025?");
const ordinal = memory.ask("What is the deploy window for payments-api on 8th feb 2025?");
if (
  spelled.as_of !== "2025-02-08" || spelled.mode !== "historical" ||
  ordinal.mode !== "historical" || ordinal.as_of !== spelled.as_of || ordinal.answer !== spelled.answer || ordinal.chosen_doc_id !== spelled.chosen_doc_id
) {
  console.error("8th feb 2025 did not use the page from that day", ordinal.mode, ordinal.as_of, ordinal.answer, spelled.answer);
  process.exit(1);
}
const stillCurrent = memory.ask("What is the deploy window for payments-api now?");
if (stillCurrent.mode !== "current" || stillCurrent.answer !== "Monday 09:00-11:00 IST") {
  console.error("current cue was not kept", stillCurrent.mode, stillCurrent.answer);
  process.exit(1);
}
const rows = JSON.parse(readFileSync(path.join(dataDir, "parity.json"), "utf8")) as Row[];
const failures: string[] = [];

function same(answer: MemoryAnswer, row: Row): boolean {
  return (
    answer.skipped === row.skipped &&
    answer.mode === row.mode &&
    answer.answer === row.answer &&
    answer.entity_id === row.entity_id &&
    answer.attribute === row.attribute &&
    answer.as_of === row.as_of &&
    answer.chosen_doc_id === row.chosen_doc_id &&
    answer.chosen_edited === row.chosen_edited &&
    answer.chosen_source === row.chosen_source &&
    answer.note === row.note &&
    answer.text === row.text &&
    JSON.stringify(answer.flagged_older) === JSON.stringify(row.flagged)
  );
}

for (const row of rows) {
  const answer = memory.ask(row.question);
  if (!same(answer, row)) {
    failures.push(
      `${JSON.stringify(row.question)}\n  py ${row.mode} ${row.answer} ${row.chosen_doc_id} ${row.as_of}\n  ts ${answer.mode} ${answer.answer} ${answer.chosen_doc_id} ${answer.as_of}\n  py text ${row.text}\n  ts text ${answer.text}`,
    );
  }
}

if (!rows.length) {
  console.error("parity.json is empty");
  process.exit(1);
}
if (failures.length) {
  console.error(failures.slice(0, 12).join("\n\n"));
  console.error(`\n${failures.length} of ${rows.length} answers differ`);
  process.exit(1);
}
console.log(`matched ${rows.length} python answers`);
