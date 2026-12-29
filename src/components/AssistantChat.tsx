"use client";

import { useEffect, useRef, useState } from "react";
import { SUGGESTED_QUESTIONS, askAssistant, assistantGreeting } from "@/lib/assistant";

interface Message {
  from: "farmer" | "assistant";
  text: string;
}

/**
 * The AI Farm Assistant chat. Answers come from the farm's own numbers and
 * from the farm guides — it never makes numbers up.
 */
export default function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([
    { from: "assistant", text: assistantGreeting() },
  ]);
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const answer = askAssistant(q);
    setMessages((m) => [
      ...m,
      { from: "farmer", text: q },
      { from: "assistant", text: answer.text },
    ]);
    setDraft("");
  };

  return (
    <section className="panel" id="assistant" aria-label="Farm assistant">
      <p className="label-caps">AI farm assistant</p>
      <h2>Ask about your farm</h2>
      <p className="plain">
        It answers from your farm&rsquo;s numbers and the farm guides. It never guesses. Tap a
        question, or type your own.
      </p>
      <div className="chat-box">
        <div className="chat-log" ref={logRef}>
          {messages.map((m, i) => (
            <div key={i} className={`chat-msg ${m.from}`}>
              {m.text}
            </div>
          ))}
        </div>
        <div className="chat-chips">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button key={q} className="chip" onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a question…"
            aria-label="Type a question"
          />
          <button type="submit">Ask</button>
        </form>
      </div>
    </section>
  );
}
