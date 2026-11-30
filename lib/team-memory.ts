/** Which internal wiki or chat is the one to follow. Same rules as the Python engine. */

import { readFileSync } from "node:fs";
import path from "node:path";

export const REFERENCE = "2026-11-30";

const PHRASES: [string, string][] = [
  ["escalation channel", "escalation_channel"],
  ["deploy window", "deploy_window"],
  ["retention period", "retention_period"],
  ["rollback owner", "rollback_owner"],
  ["approval required", "approval_required"],
  ["rotation length", "rotation_length"],
  ["primary tool", "primary_tool"],
  ["sla target", "sla_target"],
];

const ATTR_TO_PHRASE: Record<string, string> = {
  escalation_channel: "escalation channel",
  deploy_window: "deploy window",
  retention_period: "retention period",
  rollback_owner: "rollback owner",
  approval_required: "approval required",
  rotation_length: "rotation length",
  primary_tool: "primary tool",
  sla_target: "SLA target",
};

export function phraseFor(attribute: string): string {
  return ATTR_TO_PHRASE[attribute] ?? attribute.replaceAll("_", " ");
}

const ALIASES: [string, string][] = [
  ["payments-api", "payments-api"],
  ["payments api", "payments-api"],
  ["payouts-api", "payouts-api"],
  ["payouts api", "payouts-api"],
  ["ledger-db", "ledger-db"],
  ["ledger db", "ledger-db"],
  ["ledger-cache", "ledger-cache"],
  ["ledger cache", "ledger-cache"],
  ["auth-service", "auth-service"],
  ["auth service", "auth-service"],
  ["notification-worker", "notification-worker"],
  ["notification worker", "notification-worker"],
  ["recon-worker", "recon-worker"],
  ["recon worker", "recon-worker"],
  ["risk-engine", "risk-engine"],
  ["risk engine", "risk-engine"],
  ["deploy-process", "deploy-process"],
  ["deploy process", "deploy-process"],
  ["oncall-rotation", "oncall-rotation"],
  ["oncall rotation", "oncall-rotation"],
  ["on-call rotation", "oncall-rotation"],
  ["incident-severity", "incident-severity"],
  ["incident severity", "incident-severity"],
  ["access-request", "access-request"],
  ["access request", "access-request"],
  ["expense-reimbursement", "expense-reimbursement"],
  ["expense reimbursement", "expense-reimbursement"],
  ["code-review-policy", "code-review-policy"],
  ["code review policy", "code-review-policy"],
  ["code review", "code-review-policy"],
  ["corp-vpn", "corp-vpn"],
  ["corp vpn", "corp-vpn"],
  ["password-manager", "password-manager"],
  ["password manager", "password-manager"],
  ["password-management", "password-manager"],
  ["password management", "password-manager"],
];

const EVENT_CUES: [string, string][] = [
  ["inc-0412", "EVT-OUTAGE"],
  ["payments outage", "EVT-OUTAGE"],
  ["the outage", "EVT-OUTAGE"],
  ["cloud migration", "EVT-CLOUD"],
  ["ledger split", "EVT-SPLIT"],
  ["store split", "EVT-SPLIT"],
  ["soc 2", "EVT-SOC2"],
  ["soc2", "EVT-SOC2"],
  ["series b", "EVT-SERIESB"],
  ["pci dss", "EVT-PCI"],
  ["pci", "EVT-PCI"],
  ["reorganization", "EVT-REORG"],
  ["reorganisation", "EVT-REORG"],
  ["reorg", "EVT-REORG"],
  ["seed round", "EVT-SEED"],
];

const MONTHS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5,
  june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9,
  october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};
const MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_RE = "January|February|March|April|May|June|July|August|September|Sept|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
const IS_SENTENCE = new RegExp(
  "The (?<phrase>deploy window|SLA target|retention period|rollback owner|escalation channel|approval required|rotation length|primary tool) for (?<entity>[a-z0-9-]+) is (?<value>.+?)\\.(?=\\s|$)",
  "g",
);

export type Doc = {
  doc_id: string;
  entity_id: string;
  source_type: string;
  title: string;
  text: string;
  created_date: string;
  last_edited_date: string;
  edit_kind?: string;
  supersedes?: string | null;
};

export type FlaggedDoc = { doc_id: string; value: string; edited: string; reason: string };
export type FollowedDoc = { attribute: string; value: string; doc_id: string; source: string; edited: string };

export type MemoryAnswer = {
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
  flagged_older: FlaggedDoc[];
  followed: FollowedDoc[];
  retrieval_count: number;
  note: string;
  text: string;
};

type Claim = {
  doc_id: string;
  entity_id: string;
  attribute: string;
  value: string;
  source_type: string;
  created: string;
  edited: string;
  cosmetic: boolean;
  supersedes: string | null;
};

type Scope = {
  mode: string;
  entity_id: string | null;
  attribute: string | null;
  as_of: string;
  event_id: string | null;
  note: string;
};

type When = { as_of: string; found: boolean; invalid: boolean; note: string };

type EventRow = { event_id: string; name: string; date: string };

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parts(day: string): [number, number, number] {
  const [year, month, date] = day.slice(0, 10).split("-").map(Number);
  return [year, month, date];
}

function monthEnd(year: number, month: number): string {
  return iso(year, month, new Date(Date.UTC(year, month, 0)).getUTCDate());
}

function addDays(day: string, count: number): string {
  const [year, month, date] = parts(day);
  const next = new Date(Date.UTC(year, month - 1, date + count));
  return iso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

function daySpan(left: string, right: string): number {
  const [y1, m1, d1] = parts(left);
  const [y2, m2, d2] = parts(right);
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000);
}

function calendarDay(year: number, month: number, day: number): string | null {
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return iso(year, month, day);
}

function escapeReg(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function knownOn(claim: Claim, day: string): string | null {
  if (claim.created > day) return null;
  if (claim.edited <= day) return claim.edited;
  return claim.created;
}

function cosmetic(doc: Doc): boolean {
  if (doc.edit_kind === "cosmetic") return true;
  const text = doc.text.toLowerCase();
  return text.includes("formatting pass") || text.includes("layout cleanup");
}

function claimsFromDoc(doc: Doc): Claim[] {
  const claims: Claim[] = [];
  const pattern = new RegExp(IS_SENTENCE.source, "g");
  for (const match of doc.text.matchAll(pattern)) {
    const phrase = match.groups?.phrase ?? "";
    const attribute = phrase === "SLA target" ? "sla_target" : PHRASES.find(([label]) => label === phrase.toLowerCase())?.[1] ?? "";
    claims.push({
      doc_id: doc.doc_id,
      entity_id: match.groups?.entity ?? "",
      attribute,
      value: match.groups?.value ?? "",
      source_type: doc.source_type,
      created: doc.created_date.slice(0, 10),
      edited: doc.last_edited_date.slice(0, 10),
      cosmetic: cosmetic(doc),
      supersedes: doc.supersedes ?? null,
    });
  }
  return claims;
}

function answerText(answer: Omit<MemoryAnswer, "text">): string {
  if (answer.skipped) return "Skipped retrieval. This is not a Kestrel Pay question.";
  if (!answer.answer) return answer.note || "No matching Kestrel Pay record.";
  if (answer.mode === "timeless" && answer.attribute === null && answer.followed.length === 0) return answer.answer;
  const attribute = ATTR_TO_PHRASE[answer.attribute ?? ""] ?? answer.attribute ?? "note";
  const lines: string[] = [];
  if (answer.note) lines.push(answer.note);
  const parts = answer.followed.length
    ? answer.followed
    : [{ attribute: answer.attribute ?? "", value: answer.answer, doc_id: answer.chosen_doc_id ?? "", source: answer.chosen_source ?? "", edited: answer.chosen_edited ?? "" }];
  for (const part of parts) {
    const phrase = ATTR_TO_PHRASE[part.attribute] ?? (part.attribute || attribute);
    lines.push(
      answer.mode === "timeless"
        ? `The ${phrase} for ${answer.entity_id} is ${part.value} (${part.doc_id}, ${part.source}, edited ${part.edited}).`
        : `As of ${answer.as_of || "now"}, the ${phrase} for ${answer.entity_id} is ${part.value} (${part.doc_id}, ${part.source}, edited ${part.edited}).`,
    );
  }
  for (const item of answer.flagged_older) {
    if (item.edited > (answer.chosen_edited || "")) {
      lines.push(`Flagged ${item.doc_id} edited ${item.edited}: ${item.reason}; it still says ${item.value}.`);
    } else if (item.edited === (answer.chosen_edited || "")) {
      lines.push(`Same-day doc ${item.doc_id} still says ${item.value} (${item.reason}).`);
    } else {
      lines.push(`Older doc ${item.doc_id} edited ${item.edited} still says ${item.value} (${item.reason}).`);
    }
  }
  return lines.join(" ");
}

function definitionPattern(entityId: string): RegExp {
  return new RegExp(`(?:^|[.]\\s)${escapeReg(entityId)} is .+?\\.`);
}

function definitionSentences(text: string, entityId: string): string {
  const found = text.match(definitionPattern(entityId));
  if (!found || found.index === undefined) return "";
  const body = found[0].replace(/^\.\s*/, "");
  const rest = text.slice(found.index + found[0].length).match(/^(?:\s*[^.]+?\.){0,2}/);
  return `${body}${rest?.[0] ?? ""}`.replace(/\s+/g, " ").trim();
}

function finish(answer: Omit<MemoryAnswer, "text" | "followed"> & { followed?: FollowedDoc[] }): MemoryAnswer {
  const full = { followed: [] as FollowedDoc[], ...answer };
  return { ...full, text: answerText(full) };
}

function rank(claim: Claim, asOf: string): [string, number, number, string] {
  return [knownOn(claim, asOf) ?? "0000-01-01", claim.supersedes ? 1 : 0, claim.source_type === "slack" ? 1 : 0, claim.doc_id];
}

function better(a: [string, number, number, string], b: [string, number, number, string]): boolean {
  for (let i = 0; i < 4; i += 1) {
    if (a[i] === b[i]) continue;
    return a[i] > b[i];
  }
  return false;
}

function flagConflicts(winner: Claim, pool: Claim[], docsById: Map<string, Doc>, asOf: string): FlaggedDoc[] {
  const flagged: FlaggedDoc[] = [];
  const seen = new Set<string>();
  const winnerKnown = knownOn(winner, asOf) ?? winner.created;
  const add = (claim: Claim, reason: string) => {
    if (seen.has(claim.doc_id) || claim.doc_id === winner.doc_id || claim.value === winner.value) return;
    if (claim.attribute !== winner.attribute || claim.entity_id !== winner.entity_id) return;
    const known = knownOn(claim, asOf);
    if (!known || known > asOf) return;
    seen.add(claim.doc_id);
    flagged.push({ doc_id: claim.doc_id, value: claim.value, edited: known, reason });
  };
  if (winner.supersedes && docsById.has(winner.supersedes)) {
    for (const claim of pool) if (claim.doc_id === winner.supersedes) add(claim, "superseded snapshot");
  }
  const losers = pool.filter(
    (claim) => claim.attribute === winner.attribute && claim.entity_id === winner.entity_id && claim.value !== winner.value && claim.doc_id !== winner.doc_id && knownOn(claim, asOf),
  );
  if (losers.length) {
    const latest = losers.reduce((best, claim) => {
      const key = knownOn(claim, asOf) ?? claim.created;
      const bestKey = knownOn(best, asOf) ?? best.created;
      if (key > bestKey || (key === bestKey && claim.doc_id > best.doc_id)) return claim;
      return best;
    });
    const latestKnown = knownOn(latest, asOf) ?? latest.created;
    const reason = latest.cosmetic && latest.edited <= asOf && latestKnown > winnerKnown
      ? "newer formatting pass restates an old value"
      : latest.cosmetic
        ? "formatting pass restates an old value"
        : "older conflicting document";
    add(latest, reason);
  }
  return flagged;
}

function entitiesIn(text: string): string[] {
  const found: string[] = [];
  for (const [alias, entityId] of ALIASES) {
    if (new RegExp(`(?<![a-z0-9])${escapeReg(alias)}(?![a-z0-9])`).test(text) && !found.includes(entityId)) found.push(entityId);
  }
  return found;
}

function attributeIn(text: string): string | null {
  if (/\bsla\b/.test(text)) return "sla_target";
  for (const [phrase, attribute] of PHRASES) if (text.includes(phrase)) return attribute;
  if (/\bwho (?:approves|may approve|has to approve)\b/.test(text) || /\bapprov/.test(text)) return "approval_required";
  if (/\bwhich tool\b/.test(text)) return "primary_tool";
  if (/\brollback\b/.test(text)) return "rollback_owner";
  if (/\bretention\b/.test(text)) return "retention_period";
  if (/\brotation\b/.test(text)) return "rotation_length";
  if (/\bescalation\b/.test(text)) return "escalation_channel";
  return null;
}

function eventIn(text: string): string | null {
  for (const [cue, eventId] of EVENT_CUES) {
    if (new RegExp(`(?<![a-z0-9])${escapeReg(cue)}(?![a-z0-9])`).test(text)) return eventId;
  }
  return null;
}

function clamp(day: string, reference: string): When {
  if (day > reference) {
    return { as_of: reference, found: true, invalid: false, note: `The question date ${day} is after ${reference}, so this uses the reference date.` };
  }
  return { as_of: day, found: true, invalid: false, note: "" };
}

function asOf(text: string, reference: string, eventId: string | null, events: Map<string, EventRow>): When {
  const isoMatch = text.match(/\b((?:19|20)\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const parsed = calendarDay(...parts(isoMatch[1]));
    if (!parsed) return { as_of: reference, found: false, invalid: true, note: "" };
    return clamp(parsed, reference);
  }
  const onDay = text.match(new RegExp(`\\bon\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\s+((?:19|20)\\d{2})\\b`, "i"));
  if (onDay) {
    const parsed = calendarDay(Number(onDay[3]), MONTHS[onDay[2].toLowerCase()], Number(onDay[1]));
    if (!parsed) return { as_of: reference, found: false, invalid: true, note: "" };
    return clamp(parsed, reference);
  }
  const inMonth = text.match(new RegExp(`\\b(?:in|during)\\s+(${MONTH_RE})\\s+((?:19|20)\\d{2})\\b`, "i"));
  if (inMonth) return clamp(monthEnd(Number(inMonth[2]), MONTHS[inMonth[1].toLowerCase()]), reference);
  const lastMonth = text.match(new RegExp(`\\blast\\s+(${MONTH_RE})\\b`, "i"));
  if (lastMonth) {
    const month = MONTHS[lastMonth[1].toLowerCase()];
    const [year, refMonth] = parts(reference);
    return clamp(monthEnd(month < refMonth ? year : year - 1, month), reference);
  }
  const bareMonth = text.match(new RegExp(`\\b(?:in|during)\\s+(${MONTH_RE})\\b`, "i"));
  if (bareMonth) {
    const month = MONTHS[bareMonth[1].toLowerCase()];
    const [year, refMonth] = parts(reference);
    return clamp(monthEnd(month <= refMonth ? year : year - 1, month), reference);
  }
  const bareYear = text.match(/\b(?:in|during)\s+((?:19|20)\d{2})\b/);
  if (bareYear) return clamp(iso(Number(bareYear[1]), 12, 31), reference);
  if (eventId) return { as_of: events.get(eventId)!.date < reference ? events.get(eventId)!.date : reference, found: true, invalid: false, note: "" };
  return { as_of: reference, found: false, invalid: false, note: "" };
}

function scopeFor(question: string, reference: string, events: Map<string, EventRow>): Scope {
  const text = (question || "").toLowerCase().replaceAll("’", "'").split(/\s+/).filter(Boolean).join(" ");
  const entities = entitiesIn(text);
  if (entities.length > 1) return { mode: "ambiguous", entity_id: null, attribute: null, as_of: reference, event_id: null, note: `Name one system. This question matches ${entities.join(" and ")}.` };
  let entityId = entities[0] ?? null;
  const attribute = attributeIn(text);
  const eventId = eventIn(text);
  let internal = Boolean(entityId || attribute || eventId || /\b(kestrel|runbook|on-?call)\b/.test(text) || /\b(?:our|the) process\b/.test(text));
  if (/\b(?:our|the) process\b/.test(text) && !entityId) {
    entityId = "deploy-process";
    internal = true;
  }
  if (!internal) return { mode: "skip", entity_id: null, attribute: null, as_of: reference, event_id: null, note: "" };
  if (/\b(how did we handle|what happened|postmortem|write[- ]?up)\b/.test(text) && eventId) {
    if (!entityId && eventId === "EVT-OUTAGE") entityId = "payments-api";
    const eventDay = events.get(eventId)!.date;
    const stated = asOf(text, reference, null, events);
    if (stated.invalid) return { mode: "invalid_date", entity_id: null, attribute: null, as_of: reference, event_id: null, note: "That date is not a real calendar day." };
    let note = "";
    if (stated.found && (parts(stated.as_of)[0] !== parts(eventDay)[0] || parts(stated.as_of)[1] !== parts(eventDay)[1])) {
      note = `${events.get(eventId)!.name} was on ${eventDay}, so this uses that date rather than ${MONTH_NAMES[parts(stated.as_of)[1]]} ${parts(stated.as_of)[0]} in the question.`;
    }
    return { mode: "event", entity_id: entityId, attribute, as_of: eventDay, event_id: eventId, note };
  }
  const parsed = asOf(text, reference, eventId, events);
  if (parsed.invalid) return { mode: "invalid_date", entity_id: entityId, attribute, as_of: reference, event_id: null, note: "That date is not a real calendar day." };
  const explicit = parsed.found || eventId !== null;
  const currentCue = /\b(now|current|currently|today|nowadays|right now|at present)\b/.test(text);
  let mode = explicit && parsed.as_of !== reference ? "historical" : "current";
  let day = parsed.as_of;
  if (!explicit) {
    mode = attribute || currentCue ? "current" : "timeless";
    day = reference;
  }
  return { mode, entity_id: entityId, attribute, as_of: day, event_id: eventId, note: parsed.note };
}

export class TeamMemory {
  constructor(
    private claims: Claim[],
    private docsById: Map<string, Doc>,
    private events: Map<string, EventRow>,
    private reference = REFERENCE,
  ) {}

  static readCorpus(dataDir: string): { docs: Doc[]; events: EventRow[] } {
    const ground = JSON.parse(readFileSync(path.join(dataDir, "ground_truth.json"), "utf8")) as { events: EventRow[] };
    const docs = readFileSync(path.join(dataDir, "documents.jsonl"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Doc);
    return { docs, events: ground.events };
  }

  static fromDir(dataDir: string, extra: Doc[] = []): TeamMemory {
    const corpus = TeamMemory.readCorpus(dataDir);
    return TeamMemory.fromData([...corpus.docs, ...extra], corpus.events);
  }

  static fromData(docs: Doc[], events: EventRow[]): TeamMemory {
    const claims = docs.flatMap(claimsFromDoc);
    return new TeamMemory(claims, new Map(docs.map((doc) => [doc.doc_id, doc])), new Map(events.map((event) => [event.event_id, event])));
  }

  ask(question: string): MemoryAnswer {
    const scope = scopeFor(question, this.reference, this.events);
    if (scope.mode === "skip") return finish({ question, skipped: true, mode: "skip", answer: "", entity_id: null, attribute: null, as_of: null, chosen_doc_id: null, chosen_edited: null, chosen_source: null, flagged_older: [], followed: [], retrieval_count: 0, note: "" });
    if (scope.mode === "ambiguous" || scope.mode === "invalid_date") {
      return finish({ question, skipped: false, mode: scope.mode, answer: "", entity_id: null, attribute: null, as_of: null, chosen_doc_id: null, chosen_edited: null, chosen_source: null, flagged_older: [], followed: [], retrieval_count: 0, note: scope.note });
    }
    if (scope.mode === "event") return this.answerEvent(question, scope);
    const pool = this.claims.filter((claim) => claim.entity_id === scope.entity_id && (scope.attribute === null || claim.attribute === scope.attribute) && knownOn(claim, scope.as_of));
    return scope.attribute === null ? this.answerNewest(question, scope, pool) : this.answerValue(question, scope, pool);
  }

  titleFor(docId: string | null): string | null {
    return docId ? this.docsById.get(docId)?.title ?? null : null;
  }

  private empty(question: string, scope: Scope): MemoryAnswer {
    return finish({ question, skipped: false, mode: scope.mode, answer: "", entity_id: scope.entity_id, attribute: scope.attribute, as_of: scope.as_of, chosen_doc_id: null, chosen_edited: null, chosen_source: null, flagged_older: [], followed: [], retrieval_count: 0, note: this.whyEmpty(scope) });
  }

  private whyEmpty(scope: Scope): string {
    const phrase = ATTR_TO_PHRASE[scope.attribute ?? ""] ?? "record";
    if (!scope.entity_id) return `Name the system whose ${phrase} you want.`;
    const own = this.claims.filter((claim) => claim.entity_id === scope.entity_id);
    if (!own.length) return `No Kestrel Pay record names ${scope.entity_id}.`;
    if (scope.attribute && !own.some((claim) => claim.attribute === scope.attribute)) return `${scope.entity_id} has no ${phrase} in the records.`;
    const later = own.filter((claim) => scope.attribute === null || claim.attribute === scope.attribute).map((claim) => claim.created);
    if (later.length && later.reduce((min, day) => (day < min ? day : min)) > scope.as_of) {
      const first = later.reduce((min, day) => (day < min ? day : min));
      return `No record for the ${phrase} for ${scope.entity_id} on ${scope.as_of}. The first record is ${first}.`;
    }
    return `No record for the ${phrase} for ${scope.entity_id} on ${scope.as_of}.`;
  }

  private answerValue(question: string, scope: Scope, pool: Claim[]): MemoryAnswer {
    const substantive = pool.filter((claim) => !claim.cosmetic);
    const contenders = substantive.length ? substantive : pool;
    if (!contenders.length) return this.empty(question, scope);
    const winner = contenders.reduce((best, claim) => (better(rank(claim, scope.as_of), rank(best, scope.as_of)) ? claim : best));
    return finish({
      question, skipped: false, mode: scope.mode, answer: winner.value, entity_id: winner.entity_id, attribute: winner.attribute, as_of: scope.as_of,
      chosen_doc_id: winner.doc_id, chosen_edited: knownOn(winner, scope.as_of) ?? winner.edited, chosen_source: winner.source_type,
      flagged_older: flagConflicts(winner, pool, this.docsById, scope.as_of), followed: [], retrieval_count: pool.length, note: scope.note,
    });
  }

  private answerNewest(question: string, scope: Scope, pool: Claim[]): MemoryAnswer {
    if (scope.mode !== "timeless") return this.answerValue(question, scope, pool);
    const attributes = [...new Set(pool.map((claim) => claim.attribute))].sort();
    if (!scope.entity_id || !attributes.length) return this.empty(question, scope);
    const phrases = attributes.map((attribute) => ATTR_TO_PHRASE[attribute] ?? attribute.replaceAll("_", " "));
    const recorded = phrases.length === 1 ? `the ${phrases[0]}` : `${phrases.slice(0, -1).map((phrase) => `the ${phrase}`).join(", ")} and the ${phrases[phrases.length - 1]}`;
    const doc = this.definitionDoc(scope.entity_id);
    const described = doc ? definitionSentences(doc.text, scope.entity_id) : "";
    const answer = described
      ? `${described} The pages also record ${recorded}.`
      : `The ${scope.entity_id} pages do not say what ${scope.entity_id} is. They record ${recorded}.`;
    return finish({
      question, skipped: false, mode: scope.mode, answer,
      entity_id: scope.entity_id, attribute: null, as_of: scope.as_of,
      chosen_doc_id: doc?.doc_id ?? null, chosen_edited: doc ? doc.last_edited_date.slice(0, 10) : null, chosen_source: doc?.source_type ?? null,
      flagged_older: [], followed: [], retrieval_count: pool.length, note: scope.note,
    });
  }

  private definitionDoc(entityId: string): Doc | null {
    const pattern = definitionPattern(entityId);
    const docs = [...this.docsById.values()].filter((doc) => doc.entity_id === entityId && doc.created_date.slice(0, 10) <= this.reference && pattern.test(doc.text));
    if (!docs.length) return null;
    return docs.reduce((best, doc) => (doc.last_edited_date > best.last_edited_date ? doc : best));
  }

  private answerEvent(question: string, scope: Scope): MemoryAnswer {
    const event = this.events.get(scope.event_id!)!;
    const eventDay = event.date;
    const start = addDays(eventDay, -5);
    const plus14 = addDays(eventDay, 14);
    const boundedEnd = plus14 < this.reference ? plus14 : this.reference;
    let pool = this.eventClaims(scope, start, boundedEnd);
    let notes = pool.filter((claim) => (claim.source_type === "postmortem" || claim.source_type === "meeting-notes") && !claim.cosmetic);
    let delayed = false;
    if (scope.entity_id && !notes.length) {
      const lateEnd = addDays(eventDay, 60) < this.reference ? addDays(eventDay, 60) : this.reference;
      const late = this.delayedNotes(scope, event, eventDay, lateEnd);
      if (late.length) {
        notes = late;
        pool = late;
        delayed = true;
      }
    }
    const substantive = pool.filter((claim) => !claim.cosmetic);
    const contenders = notes.length ? notes : substantive.length ? substantive : pool;
    if (!contenders.length) {
      return finish({
        question, skipped: false, mode: "event", answer: "", entity_id: scope.entity_id, attribute: scope.attribute, as_of: eventDay,
        chosen_doc_id: null, chosen_edited: null, chosen_source: null, flagged_older: [], retrieval_count: 0,
        note: `No write-up for ${scope.entity_id || "Kestrel Pay"} around ${event.name} on ${eventDay}.`,
      });
    }
    const winner = contenders.reduce((best, claim) => {
      const key = [claim.source_type === "postmortem" || claim.source_type === "meeting-notes" ? 0 : 1, Math.abs(daySpan(claim.edited, eventDay)), claim.doc_id] as const;
      const bestKey = [best.source_type === "postmortem" || best.source_type === "meeting-notes" ? 0 : 1, Math.abs(daySpan(best.edited, eventDay)), best.doc_id] as const;
      if (key[0] !== bestKey[0]) return key[0] < bestKey[0] ? claim : best;
      if (key[1] !== bestKey[1]) return key[1] < bestKey[1] ? claim : best;
      return key[2] < bestKey[2] ? claim : best;
    });
    const reported = delayed ? winner.edited : eventDay;
    const recorded = `${event.name} was on ${eventDay}. The ${winner.entity_id} decision was recorded on ${winner.edited}.`;
    const note = delayed ? (scope.note ? `${scope.note} ${recorded}` : recorded) : scope.note;
    return finish({
      question, skipped: false, mode: "event", answer: winner.value, entity_id: winner.entity_id, attribute: winner.attribute, as_of: reported,
      chosen_doc_id: winner.doc_id, chosen_edited: winner.edited, chosen_source: winner.source_type,
      flagged_older: flagConflicts(winner, pool, this.docsById, reported), retrieval_count: pool.length, note,
    });
  }

  private eventClaims(scope: Scope, start: string, end: string): Claim[] {
    return this.claims.filter((claim) => {
      if (scope.entity_id && claim.entity_id !== scope.entity_id) return false;
      if (scope.attribute && claim.attribute !== scope.attribute) return false;
      if (!knownOn(claim, end)) return false;
      if (claim.edited < start && claim.created < start) return false;
      return (claim.edited >= start && claim.edited <= end) || (claim.created >= start && claim.created <= end);
    });
  }

  private delayedNotes(scope: Scope, event: EventRow, eventDay: string, lateEnd: string): Claim[] {
    const name = event.name.toLowerCase();
    return this.claims.filter((claim) => {
      if (claim.entity_id !== scope.entity_id || claim.cosmetic) return false;
      if (scope.attribute && claim.attribute !== scope.attribute) return false;
      if (claim.source_type !== "postmortem" && claim.source_type !== "meeting-notes") return false;
      if (!(eventDay < claim.edited && claim.edited <= lateEnd)) return false;
      const doc = this.docsById.get(claim.doc_id);
      return `${doc?.title ?? ""} ${doc?.text ?? ""}`.toLowerCase().includes(name);
    });
  }
}

export function decisionFromMessage(text: string): { entityId: string; attribute: string; phrase: string; value: string; sentence: string } | null {
  const found = text.match(/The (deploy window|SLA target|retention period|rollback owner|escalation channel|approval required|rotation length|primary tool) for ([a-z0-9-]+) is (.+?)\.(?=\s|$)/);
  if (found) {
    const attribute = found[1] === "SLA target" ? "sla_target" : PHRASES.find(([label]) => label === found[1].toLowerCase())?.[1] ?? "";
    return { entityId: found[2], attribute, phrase: ATTR_TO_PHRASE[attribute], value: found[3], sentence: found[0] };
  }
  const lower = text.toLowerCase();
  const entities = entitiesIn(lower);
  const attribute = attributeIn(lower);
  if (entities.length !== 1 || !attribute) return null;
  const phrase = ATTR_TO_PHRASE[attribute];
  const cues = ALIASES.filter(([, id]) => id === entities[0]).map(([alias]) => alias);
  cues.push(phrase);
  if (attribute === "sla_target") cues.push("sla");
  let value = ` ${text} `;
  for (const cue of cues.sort((a, b) => b.length - a.length)) value = value.replace(new RegExp(escapeReg(cue), "ig"), " ");
  value = value.replace(/\b(the|for|is|to|now|set|update|change|make|should|be|becomes|will|please|a|an|our|who|approve|approves|approved)\b/gi, " ");
  value = value.replace(/\s+/g, " ").replace(/^[\s,:\-]+|[\s.?!]+$/g, "").trim();
  if (!value) return null;
  return { entityId: entities[0], attribute, phrase, value, sentence: `The ${phrase} for ${entities[0]} is ${value}.` };
}
