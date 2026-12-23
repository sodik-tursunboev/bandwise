'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Trash2, BookOpen, Download } from '@/components/ui/icons';
import { supabase } from '@/lib/supabaseClient';
import EmptyState from './EmptyState';

const TYPE_LABELS = {
  reading: 'Reading',
  listening: 'Listening',
  reading_exam: 'Reading Exam',
  listening_exam: 'Listening Exam',
};

export default function MistakeBank() {
  const [mistakes, setMistakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase.from('mistakes').select('*').order('created_at', { ascending: false }).limit(50);
    setMistakes(data || []);
    setLoading(false);
  };

  const remove = async (id) => {
    if (!supabase) return;
    setMistakes((prev) => prev.filter((m) => m.id !== id));
    await supabase.from('mistakes').delete().eq('id', id);
  };

  const exportMistakes = () => {
    const text = filtered
      .map((m) => `Q: ${m.question}\nYour answer: ${m.user_answer || '—'}\nCorrect: ${m.correct_answer || '—'}\n`)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-mistake-bank.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = filter === 'all' ? mistakes : mistakes.filter((m) => m.type === filter);
  const types = ['all', ...new Set(mistakes.map((m) => m.type))];

  return (
    <div className="card p-5 space-y-3">
      <h2 className="h-display text-[18px] text-ink flex items-center justify-between gap-2">
        <span className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-brand" /> Mistake Bank</span>
        {mistakes.length > 0 && (
          <button onClick={exportMistakes} className="btn btn-outline btn-sm">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        )}
      </h2>
      <p className="text-[13px] text-sub">Questions you got wrong, saved here so you can review and learn from them.</p>

      {loading ? (
        <p className="text-[15px] text-sub animate-pulse">Loading…</p>
      ) : mistakes.length === 0 ? (
        <EmptyState
          emoji=""
          message="Nothing here yet — your Reading and Listening mistakes will appear here automatically so you can turn them into wins!"
        />
      ) : (
        <>
          {types.length > 2 && (
            <div className="flex flex-wrap gap-1.5">
              {types.map((t) => (
                <button
                  key={t}
                  onClick={() => setFilter(t)}
                  className={`rounded-full px-3 py-1 text-[13px] font-semibold border transition-colors ${
 filter === t ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
                >
                  {t === 'all' ? 'All' : TYPE_LABELS[t] || t}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {filtered.map((m) => (
              <div key={m.id} className="rounded-2xl bg-bad-soft border border-bad px-3 py-2.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink flex items-start gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-bad shrink-0 mt-0.5" />
                    {m.question}
                  </p>
                  <button onClick={() => remove(m.id)} className="shrink-0 text-sub hover:text-ink">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {m.user_answer && <p className="text-[13px] text-bad pl-4.5">Your answer: {m.user_answer}</p>}
                {m.correct_answer && <p className="text-[13px] text-ink pl-4.5">Correct: {m.correct_answer}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
