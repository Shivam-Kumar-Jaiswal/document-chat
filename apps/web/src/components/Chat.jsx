import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

export default function Chat({ workspaceId, canAsk }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const bottom = useRef(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  async function ask(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;

    setQuestion('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setBusy(true);
    try {
      const data = await api.chat(workspaceId, q);
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: err.message, isError: true },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card chat">
      <h3>Chat</h3>
      <div className="messages">
        {messages.length === 0 && (
          <p className="muted">
            {canAsk
              ? 'Ask a question about your documents.'
              : 'Upload a PDF and wait until it is ready, then ask questions.'}
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}${m.isError ? ' error' : ''}`}>
            <p>{m.text}</p>
            {m.sources?.length > 0 && (
              <ul className="sources">
                {m.sources.map((s) => (
                  <li key={s.n} title={s.snippet}>
                    [{s.n}] {s.filename}, page {s.page}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        {busy && <p className="muted">Thinking…</p>}
        <div ref={bottom} />
      </div>
      <form onSubmit={ask} className="row">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question…"
          maxLength={1000}
          disabled={!canAsk}
        />
        <button type="submit" disabled={!canAsk || busy}>Ask</button>
      </form>
    </section>
  );
}