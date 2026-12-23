'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Rocket, MessageCircle, Sparkles } from '@/components/ui/icons';
import LiveSpeechChat from './LiveSpeechChat';
import RobotMascot from './RobotMascot';
import { supabase } from '@/lib/supabaseClient';
import { logSession } from '@/lib/logSession';

const WELCOME = {
  role: 'assistant',
  text: "Hiii Emma! I'm so excited to practice English with you today. Tell me about your day, or ask me anything about IELTS!",
  tip: '',
};

export default function ChatTab({ seed }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadedHistory, setLoadedHistory] = useState(false);
  const bottomRef = useRef(null);
  const lastSeedTs = useRef(null);
  const loggedSessionToday = useRef(false);

  useEffect(() => {
    bottomRef.current?.parentElement?.scrollTo({ top: 1e6, behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (seed && seed.ts !== lastSeedTs.current) {
      lastSeedTs.current = seed.ts;
      sendMessage(seed.raw ? seed.text : `Let's talk about this: ${seed.text}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  const loadHistory = async () => {
    if (!supabase) {
      setLoadedHistory(true);
      return;
    }
    const { data, error } = await supabase.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(100);
    if (!error && data && data.length > 0) {
      setMessages(data.map((d) => ({ role: d.role, text: d.text, tip: d.tip || '' })));
    }
    setLoadedHistory(true);
  };

  const saveMessage = async (msg) => {
    if (!supabase) return;
    await supabase.from('chat_messages').insert({ role: msg.role, text: msg.text, tip: msg.tip || null });
  };

  const logSessionOnce = async () => {
    if (!supabase || loggedSessionToday.current) return;
    loggedSessionToday.current = true;
    await logSession({ type: 'chat' });
  };

  const sendMessage = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', text };
    const history = messages.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    saveMessage(userMsg);
    logSessionOnce();

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const aiMsg = { role: 'assistant', text: data.reply, tip: data.bandBoosterTip };
      setMessages((prev) => [...prev, aiMsg]);
      saveMessage(aiMsg);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: "Oops, I got a bit tangled up! Could you try sending that again?", tip: '' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleLiveExchange = ({ role, text }) => {
    const msg = { role, text, tip: '' };
    setMessages((prev) => [...prev, msg]);
    saveMessage(msg);
    logSessionOnce();
  };

  return (
    <div className="flex flex-col h-[70vh] card overflow-hidden">

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4 space-y-4 bg-white">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col animate-rise ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            {m.role === 'assistant' && (
              <div className="flex items-center gap-1.5 mb-1 ml-1">
                <RobotMascot inline size={22} />
                <span className="text-[13px] text-sub font-semibold">Sara</span>
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed ${
 m.role === 'user' ? ' bg-ink text-white rounded-br-md' : 'bg-mist text-ink rounded-bl-md'
 }`}
            >
              {m.text}
            </div>
            {m.role === 'assistant' && m.tip && (
              <div className="mt-1.5 max-w-[85%] rounded-2xl bg-good-soft border border-good px-3 py-2 text-[13px] text-ink flex items-start gap-1.5 animate-pop">
                <Rocket className="w-3.5 h-3.5 mt-0.5 shrink-0 text-ink" />
                <span>
                  <strong>Band Booster Tip:</strong> {m.tip}
                </span>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-start animate-rise">
            <div className="rounded-[20px] rounded-bl-md bg-mist px-4 py-3 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-ink animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-ink animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-ink animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer + live voice */}
      <div className="border-t border-line p-3 bg-white space-y-3 shrink-0">
        <div className="flex justify-center">
          <LiveSpeechChat onExchange={handleLiveExchange} />
        </div>
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Type your message to Sara…"
            className="input"
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading}
            className="btn btn-primary btn-icon"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
