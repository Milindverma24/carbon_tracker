import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';

const GREETING = {
  role: 'CHATBOT',
  text: "Ask me how to cut your footprint: commuting, cooking, cooling, shopping. I'll keep answers short and practical.",
};

const STARTERS = [
  'How much do I save taking the metro instead of driving 15 km?',
  'Ways to cut my AC electricity bill this summer',
  'Low-carbon lunch ideas for the office',
];

/** Renders the plain-text/markdown-ish replies as paragraphs and lists without pulling in a markdown parser. */
function Reply({ text }) {
  const blocks = [];
  let list = null;
  text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .split('\n')
    .forEach((raw) => {
      const line = raw.trim();
      const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (item) {
        if (!list) {
          list = [];
          blocks.push(list);
        }
        list.push(item[1]);
      } else {
        list = null;
        if (line) blocks.push(line.replace(/^#+\s*/, ''));
      }
    });
  return (
    <div className="space-y-2">
      {blocks.map((b, i) =>
        Array.isArray(b) ? (
          <ul key={i} className="list-disc space-y-1 pl-4">
            {b.map((li, j) => (
              <li key={j}>{li}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b}</p>
        ),
      )}
    </div>
  );
}

const AIChatbot = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([GREETING]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, open, loading]);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const send = async (preset) => {
    const text = (preset ?? input).trim();
    if (!text || loading) return;
    if (text.length > 1000) {
      setMessages((m) => [...m, { role: 'CHATBOT', text: 'That message is too long. Keep it under 1,000 characters.', error: true }]);
      return;
    }
    setInput('');
    const history = messages.filter((m, i) => i > 0 && !m.error).map((m) => ({ role: m.role, message: m.text }));
    setMessages((m) => [...m, { role: 'USER', text }]);
    setLoading(true);
    try {
      const res = await api.post('/api/ai/chat', { message: text, chatHistory: history.slice(-10) });
      const data = res.data?.data ?? {};
      setMessages((m) => [...m, { role: 'CHATBOT', text: data.text, error: data.status !== 'ok' }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'CHATBOT', text: getErrorMessage(err, "The assistant didn't respond. Try again in a moment."), error: true }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-canopy px-4 py-3 text-sm font-semibold text-white shadow-pop hover:bg-canopy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy-300 focus-visible:ring-offset-2"
        >
          <MessageCircle size={18} />
          Ask for tips
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Footprint assistant"
          className="panel flex h-[min(560px,calc(100vh-2rem))] w-[calc(100vw-2rem)] animate-fade-in flex-col overflow-hidden shadow-pop sm:w-[380px]"
        >
          <header className="flex items-center justify-between bg-canopy px-4 py-3 text-white">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Footprint assistant</h2>
              <p className="text-xs text-canopy-200">General guidance, not a substitute for your own numbers</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-canopy-100 hover:bg-white/10 hover:text-white" aria-label="Close assistant">
              <X size={18} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-mist px-4 py-4 text-sm leading-relaxed" aria-live="polite">
            {messages.map((m, i) =>
              m.role === 'USER' ? (
                <div key={i} className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-canopy px-3.5 py-2.5 text-white">
                  {m.text}
                </div>
              ) : (
                <div
                  key={i}
                  className={`max-w-[90%] rounded-xl rounded-bl-sm border px-3.5 py-2.5 ${m.error ? 'border-turmeric/40 bg-turmeric-soft text-turmeric-deep' : 'border-line bg-white text-body'}`}
                >
                  <Reply text={m.text || ''} />
                </div>
              ),
            )}
            {loading && (
              <div className="inline-flex gap-1 rounded-xl border border-line bg-white px-3.5 py-3" aria-label="Assistant is typing">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" style={{ animationDelay: `${d * 180}ms` }} />
                ))}
              </div>
            )}
            {messages.length === 1 && !loading && (
              <div className="space-y-2 pt-1">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="block w-full rounded-lg border border-line bg-white px-3 py-2 text-left text-sm text-body hover:border-canopy-200 hover:text-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="flex items-center gap-2 border-t border-line bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor="assistant-input" className="sr-only">
              Your question
            </label>
            <input
              id="assistant-input"
              ref={inputRef}
              className="input flex-1"
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question"
              autoComplete="off"
            />
            <button type="submit" className="btn-primary px-3" disabled={loading || !input.trim()} aria-label="Send">
              <Send size={16} />
            </button>
          </form>
        </section>
      )}
    </div>
  );
};

export default AIChatbot;
