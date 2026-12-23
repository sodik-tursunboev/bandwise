'use client';

import { useState } from 'react';
import { Lightbulb, Sparkles, PlusCircle, Loader2, Check } from '@/components/ui/icons';
import { supabase } from '@/lib/supabaseClient';
import { playPop } from '@/lib/sounds';

/**
 * Drop-in "Extract Band 9 Words" button. Scans the text she just read or
 * listened to, pulls out genuinely advanced vocabulary from it, and lets her
 * save any of them straight to her Vocabulary Vault.
 */
export default function VocabExtractor({ text, source }) {
  const [words, setWords] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState({});
  const [savingAll, setSavingAll] = useState(false);

  const extract = async () => {
    setLoading(true);
    setError('');
    setWords(null);
    setSaved({});
    try {
      const res = await fetch('/api/extract-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, source }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (!json.words?.length) throw new Error('No advanced words found in this text — try a harder passage!');
      setWords(json.words);
    } catch (err) {
      setError(err.message || 'Could not extract words right now.');
    } finally {
      setLoading(false);
    }
  };

  const saveWord = async (w, idx) => {
    if (!supabase || saved[idx]) return;
    const meaning = [
      w.partOfSpeech ? `(${w.partOfSpeech})` : '',
      w.meaning,
      w.example ? `e.g. "${w.example}"` : '',
    ].filter(Boolean).join(' ');

    const { error: err } = await supabase.from('vocabulary').insert({ word: w.word, meaning });
    if (!err) {
      playPop();
      setSaved((prev) => ({ ...prev, [idx]: true }));
    }
  };

  const saveAll = async () => {
    if (!words || !supabase) return;
    setSavingAll(true);
    for (let i = 0; i < words.length; i++) {
      if (!saved[i]) {
        // Sequential rather than parallel so the vault stays in a sensible
        // order and we don't hammer the database with simultaneous inserts.
        // eslint-disable-next-line no-await-in-loop
        await saveWord(words[i], i);
      }
    }
    setSavingAll(false);
  };

  return (
    <div className="space-y-3">
      {!words && (
        <button
          onClick={extract}
          disabled={loading}
          className="btn btn-primary"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? 'Finding Band 9 words…' : 'Extract Band 9 Words'}
        </button>
      )}

      {error && <p className="text-[13px] text-bad">{error}</p>}

      {words && (
        <div className="rounded-[20px] bg-mist p-4 space-y-3 animate-rise">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[15px] font-bold text-ink flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand" /> Band 9 Words ({words.length})
            </p>
            <button
              onClick={saveAll}
              disabled={savingAll}
              className="rounded-full bg-good-soft text-ink px-3 py-1.5 text-[13px] font-semibold hover:brightness-95 active:scale-95 transition-all disabled:opacity-60"
            >
              {savingAll ? 'Saving…' : 'Save all to Vault'}
            </button>
          </div>

          <div className="space-y-2">
            {words.map((w, i) => (
              <div key={i} className="rounded-2xl bg-white px-3 py-2.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-[15px] font-bold text-ink">
                      {w.word}
                      {w.partOfSpeech && <span className="ml-1.5 text-[13px] italic font-normal text-sub">{w.partOfSpeech}</span>}
                    </p>
                    <p className="text-[13px] text-ink">{w.meaning}</p>
                    {w.example && <p className="text-[13px] text-sub italic mt-0.5">&quot;{w.example}&quot;</p>}
                    {w.whyBand9 && (
                      <p className="text-[13px] text-brand mt-1"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{w.whyBand9}</p>
                    )}
                  </div>
                  <button
                    onClick={() => saveWord(w, i)}
                    disabled={saved[i]}
                    className={`shrink-0 rounded-full p-1.5 transition-all active:scale-90 ${
 saved[i] ? 'bg-good-soft text-ink' : 'bg-white border border-good text-ink hover:bg-mist'
 }`}
                  >
                    {saved[i] ? <Check className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button onClick={extract} className="text-[13px] text-sub underline">
            Extract again
          </button>
        </div>
      )}
    </div>
  );
}
