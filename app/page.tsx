"use client";

import { useEffect, useState } from "react";
import { Board } from "@/components/board";
import { Channel } from "@/components/channel";

const EXAMPLES = [
  "What is Docker?",
  "What is the deploy window for payments-api?",
  "What is the deploy window for payments-api now?",
  "What was the deploy window for payouts-api on 1 May 2026?",
  "How did we handle the payments outage INC-0412?",
  "How did we handle the cloud migration for corp-vpn?",
  "What is the deploy window for payments-api and payouts-api now?",
];

type Flag = { doc_id: string; value: string; edited: string; reason: string; title: string | null };
type Policy = {
  name: string;
  mode: string;
  retrieve: boolean;
  summary: string;
  entity: string | null;
  attribute: string | null;
  as_of: string | null;
  documents_considered: number;
  reader: string;
  note: string;
};
type Payload = {
  text: string;
  skipped: boolean;
  mode: string;
  answer: string;
  chosen_doc_id: string | null;
  chosen_source: string | null;
  chosen_edited: string | null;
  chosen_title: string | null;
  flagged_older: Flag[];
  policy?: Policy;
};

export default function HomePage() {
  const [question, setQuestion] = useState(EXAMPLES[1]);
  const [model, setModel] = useState("cursor");
  const [models, setModels] = useState<Array<{ id: string; label: string }>>([{ id: "cursor", label: "Cursor" }]);
  const [result, setResult] = useState<Payload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/models")
      .then((response) => response.json())
      .then((data: { models?: Array<{ id: string; label: string }> }) => {
        if (data.models?.length) setModels(data.models);
      })
      .catch(() => undefined);
  }, []);

  async function ask(next = question, nextModel = model) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: next, model: nextModel }),
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      setResult((await response.json()) as Payload);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="mark">
        <span>Kestrel Pay</span>
        <span>Reference date 30 Nov 2026</span>
      </div>
      <h1>Which page should we follow?</h1>
      <ol className="steps">
        <li>Read a current rule in the list, or ask about one system.</li>
        <li>To change a rule, post it in #decisions. Name the system and the rule.</li>
        <li>Leave documents.jsonl alone. It is the old pages the questions search.</li>
      </ol>
      <Board />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-label="Question"
        />
        <div className="models" role="group" aria-label="Model">
          {models.map((item) => (
            <button key={item.id} type="button" data-on={model === item.id ? "true" : "false"} onClick={() => setModel(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="row">
          <span className="lede">A general question such as “What is Docker?” skips the wiki. Cursor is the default model. Company questions still use the documents.</span>
          <button className="ask" type="submit" disabled={busy}>
            {busy ? "Looking…" : "Ask"}
          </button>
        </div>
      </form>
      <div className="examples">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setQuestion(example);
              void ask(example, model);
            }}
          >
            {example}
          </button>
        ))}
      </div>
      {error ? <p className="lede">{error}</p> : null}
      {result ? (
        <section className="result">
          {result.policy ? (
            <dl className="policy">
              <div className="wide">{result.policy.summary}</div>
              <dt>Policy</dt>
              <dd>{result.policy.name.replaceAll("_", " ")}</dd>
              <dt>Mode</dt>
              <dd>{result.policy.mode}</dd>
              <dt>Retrieve</dt>
              <dd>{result.policy.retrieve ? "yes" : "no"}</dd>
              <dt>Reader</dt>
              <dd>{result.policy.reader}</dd>
              <dt>Entity</dt>
              <dd>{result.policy.entity ?? "none"}</dd>
              <dt>Attribute</dt>
              <dd>{result.policy.attribute ?? "none"}</dd>
              <dt>As of</dt>
              <dd>{result.policy.as_of ?? "none"}</dd>
              <dt>Documents</dt>
              <dd>{result.policy.documents_considered}</dd>
              {result.policy.note ? (
                <>
                  <dt>Note</dt>
                  <dd>{result.policy.note}</dd>
                </>
              ) : null}
            </dl>
          ) : null}
          <p>{result.text}</p>
          {result.chosen_doc_id ? (
            <div className="meta chosen">
              <strong>Follow this.</strong> {result.chosen_title} · {result.chosen_doc_id} · {result.chosen_source} · edited {result.chosen_edited}
            </div>
          ) : null}
          {result.flagged_older.map((item) => (
            <div className="flag" key={`${item.doc_id}-${item.edited}`}>
              <strong>Do not follow.</strong> {item.title} · {item.doc_id} · edited {item.edited}. It still says {item.value}. {item.reason}.
            </div>
          ))}
        </section>
      ) : null}
      <Channel />
      <p className="foot">Fictional company. Posted messages are added to the same corpus the questions read.</p>
    </main>
  );
}
