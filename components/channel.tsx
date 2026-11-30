"use client";

import { useEffect, useState, type FormEvent } from "react";

type Message = {
  doc_id: string;
  author: string;
  text: string;
  posted_at: string;
  title: string;
};

type Current = { answer: string; entity_id: string | null; attribute: string | null; policy?: { name: string } };

export function Channel() {
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/messages");
    const data = (await response.json()) as { messages?: Message[] };
    setMessages(data.messages ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ author, text }),
      });
      const data = (await response.json()) as { error?: string; current?: Current | null; sentence?: string | null };
      if (!response.ok) throw new Error(data.error || "Could not post");
      setText("");
      if (data.current?.answer) {
        setNotice(`Current ${data.current.attribute ?? "rule"} for ${data.current.entity_id} is ${data.current.answer}. Policy ${data.current.policy?.name ?? "current latest"}.`);
      } else if (data.sentence) {
        setNotice("Saved. Ask again to read it back from the corpus.");
      } else {
        setNotice("Saved in #decisions. Name one system and one rule if this should change the current value.");
      }
      await refresh();
      window.dispatchEvent(new Event("kestrel-inbox"));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not post");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="channel">
      <header>
        <strong># decisions</strong>
        <span>Messages are stored with the wiki and Slack corpus.</span>
      </header>
      <div className="thread">
        {messages.length === 0 ? <p className="empty">No messages yet.</p> : null}
        {messages.map((message) => (
          <article key={message.doc_id}>
            <div className="avatar">{message.author.slice(0, 1).toUpperCase()}</div>
            <div>
              <div className="who">
                <strong>{message.author}</strong>
                <time>{message.posted_at.slice(0, 16).replace("T", " ")}</time>
              </div>
              <p>{message.text}</p>
            </div>
          </article>
        ))}
      </div>
      <form onSubmit={(event) => void send(event)}>
        <input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Name" aria-label="Name" />
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Message #decisions" aria-label="Message" />
        <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send"}</button>
      </form>
      {notice ? <p className="notice">{notice}</p> : null}
    </section>
  );
}
