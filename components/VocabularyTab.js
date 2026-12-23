'use client';

import { useEffect, useState } from 'react';
import { Search, MessageSquareText, PlusCircle, Trash2, BookOpen, Wand2, Download, BookMarked, Loader2 } from '@/components/ui/icons';
import { supabase } from '@/lib/supabaseClient';
import { logSession } from '@/lib/logSession';
import { playPop } from '@/lib/sounds';
import MistakeBank from './MistakeBank';

export default function VocabularyTab({ onDiscuss }) {
  const [query, setQuery] = useState('English short animated stories for learning English');
  const [videos, setVideos] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [suggested, setSuggested] = useState([]);
  const [loadingSuggest, setLoadingSuggest] = useState(false);

  const [dictQuery, setDictQuery] = useState('');
  const [dictResult, setDictResult] = useState(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState('');
  const [dictAdded, setDictAdded] = useState(false);

  const [words, setWords] = useState([]);
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [vocabFilter, setVocabFilter] = useState('');

  const searchVideos = async (q) => {
    setLoadingVideos(true);
    setSearchError('');
    try {
      const res = await fetch(`/api/youtube?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setVideos(data.videos || []);
      if (data.videos?.[0]) selectVideo(data.videos[0]);
    } catch (err) {
      setSearchError(err.message || 'Could not search videos right now.');
    } finally {
      setLoadingVideos(false);
    }
  };

  useEffect(() => {
    searchVideos(query);
    loadWords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadWords = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('vocabulary').select('*').order('created_at', { ascending: false });
    if (!error) setWords(data || []);
  };

  const selectVideo = (v) => {
    setSelected(v);
    fetchSuggestions(v.title);
  };

  const fetchSuggestions = async (title) => {
    setLoadingSuggest(true);
    setSuggested([]);
    try {
      const res = await fetch('/api/suggest-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: title }),
      });
      const data = await res.json();
      if (res.ok) setSuggested(data.words || []);
    } catch {
      // silently ignore, suggestions are a bonus feature
    } finally {
      setLoadingSuggest(false);
    }
  };

  const lookupWord = async () => {
    if (!dictQuery.trim()) return;
    setDictLoading(true);
    setDictError('');
    setDictResult(null);
    setDictAdded(false);
    try {
      const res = await fetch('/api/dictionary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: dictQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDictResult(data);
    } catch (err) {
      setDictError(err.message || "Couldn't look that up right now.");
    } finally {
      setDictLoading(false);
    }
  };

  const addDictWord = async () => {
    if (!dictResult) return;
    const meaningParts = [dictResult.partOfSpeech ? `(${dictResult.partOfSpeech})` : '', dictResult.meaning].filter(Boolean).join(' ');
    const fullMeaning = dictResult.example ? `${meaningParts} e.g. "${dictResult.example}"` : meaningParts;
    await addWord(dictResult.word, fullMeaning);
    setDictAdded(true);
  };

  const addWord = async (wordOverride, meaningOverride) => {
    const w = (wordOverride ?? newWord).trim();
    const m = (meaningOverride ?? newMeaning).trim();
    if (!w) return;
    if (!supabase) {
      setVaultError('Vocabulary saving needs Supabase keys set up.');
      return;
    }
    setVaultError('');
    const { error } = await supabase.from('vocabulary').insert({ word: w, meaning: m });
    if (error) {
      setVaultError(error.message);
    } else {
      playPop();
      if (!wordOverride) {
        setNewWord('');
        setNewMeaning('');
      }
      loadWords();
    }
  };

  const deleteWord = async (id) => {
    if (!supabase) return;
    await supabase.from('vocabulary').delete().eq('id', id);
    loadWords();
  };

  const exportWords = () => {
    const text = words.map((w) => `${w.word}${w.meaning ? ` — ${w.meaning}` : ''}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-ielts-vocabulary.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredWords = words.filter((w) => w.word.toLowerCase().includes(vocabFilter.toLowerCase()));

  const discussVideo = async () => {
    if (!supabase) {
      onDiscuss(selected.title);
      return;
    }
    await logSession({ type: 'video', topic: selected?.title?.slice(0, 120) || null });
    onDiscuss(selected.title);
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 space-y-4">
        <h2 className="h-display text-[18px] text-ink">Cartoons & Movie Clips</h2>
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchVideos(query)}
            placeholder="Search English cartoons, movies, clips…"
            className="input"
          />
          <button onClick={() => searchVideos(query)} className="btn btn-primary btn-icon">
            <Search className="w-4 h-4" />
          </button>
        </div>

        {searchError && <p className="text-[13px] text-bad">{searchError}</p>}
        {loadingVideos && <p className="text-[13px] text-sub animate-pulse">Searching for fun clips…</p>}

        {selected && (
          <div className="space-y-3">
            <div className="rounded-[20px] overflow-hidden aspect-video">
              <iframe
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${selected.id}`}
                title={selected.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-[15px] font-semibold text-ink">{selected.title}</p>
            <button onClick={discussVideo} className="btn btn-primary">
              <MessageSquareText className="w-4 h-4" /> Discuss this with AI
            </button>

            <div className="rounded-[20px] bg-mist p-3 space-y-2">
              <p className="text-[13px] font-bold text-ink flex items-center gap-1">
                <Wand2 className="w-3.5 h-3.5" /> AI-suggested words from this video
              </p>
              {loadingSuggest && <p className="text-[13px] text-sub animate-pulse">Thinking of good words…</p>}
              {!loadingSuggest && suggested.length === 0 && <p className="text-[13px] text-sub">No suggestions yet.</p>}
              <div className="space-y-1.5">
                {suggested.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-1.5">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">{s.word}</p>
                      <p className="text-[13px] text-sub">{s.meaning}</p>
                    </div>
                    <button onClick={() => addWord(s.word, s.meaning)} className="shrink-0 rounded-full bg-good-soft text-ink p-1.5 hover:brightness-95">
                      <PlusCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {videos.length > 1 && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {videos.map((v) => (
              <button key={v.id} onClick={() => selectVideo(v)} className={`rounded-2xl overflow-hidden border ${selected?.id === v.id ? 'border-brand' : 'border-transparent'}`}>
                <img src={v.thumbnail} alt={v.title} className="w-full h-16 object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="h-display text-[18px] text-ink flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-brand" /> Dictionary Search
        </h2>
        <p className="text-[13px] text-sub">Search any word to see its meaning and a real example sentence.</p>

        <div className="flex gap-2">
          <input
            value={dictQuery}
            onChange={(e) => setDictQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && lookupWord()}
            placeholder="Search any word… e.g. resilient, procrastinate"
            className="input"
          />
          <button onClick={lookupWord} disabled={dictLoading} className="btn btn-primary btn-icon">
            {dictLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          </button>
        </div>

        {dictError && <p className="text-[13px] text-bad">{dictError}</p>}

        {dictResult && (
          <div className="rounded-[20px] bg-mist p-4 space-y-2 animate-pop">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-ink text-lg">{dictResult.word}</p>
              {dictResult.partOfSpeech && (
                <span className="text-[13px] italic text-sub bg-white rounded-full px-2.5 py-0.5">{dictResult.partOfSpeech}</span>
              )}
            </div>
            <p className="text-[15px] text-ink">{dictResult.meaning}</p>
            {dictResult.example && (
              <p className="text-[13px] text-ink italic bg-white rounded-2xl px-3 py-2">&quot;{dictResult.example}&quot;</p>
            )}
            {Array.isArray(dictResult.synonyms) && dictResult.synonyms.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {dictResult.synonyms.map((syn, i) => (
                  <span key={i} className="text-[13px] bg-white text-ink rounded-full px-2.5 py-1">{syn}</span>
                ))}
              </div>
            )}
            {!dictAdded ? (
              <button onClick={addDictWord} className="btn btn-primary">
                <PlusCircle className="w-3.5 h-3.5" /> Add to Vocabulary Vault
              </button>
            ) : (
              <p className="text-[13px] text-sub">Added to your vault!</p>
            )}
          </div>
        )}
      </div>

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="h-display text-[18px] text-ink flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-brand" /> Smart Vocabulary Vault
          </h2>
          {words.length > 0 && (
            <button onClick={exportWords} className="btn btn-outline btn-sm">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          )}
        </div>

        {words.length > 3 && (
          <input
            value={vocabFilter}
            onChange={(e) => setVocabFilter(e.target.value)}
            placeholder="Search your words…"
            className="input"
          />
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="New word or idiom…"
            className="input"
          />
          <input
            value={newMeaning}
            onChange={(e) => setNewMeaning(e.target.value)}
            placeholder="Meaning / example…"
            className="input"
          />
          <button onClick={() => addWord()} className="btn btn-primary">
            <PlusCircle className="w-4 h-4" /> Add
          </button>
        </div>
        {vaultError && <p className="text-[13px] text-bad">{vaultError}</p>}

        <div className="grid sm:grid-cols-2 gap-2">
          {words.length === 0 && <p className="text-[15px] text-sub">No words saved yet — start adding some!</p>}
          {words.length > 0 && filteredWords.length === 0 && <p className="text-[15px] text-sub">No words match &quot;{vocabFilter}&quot;.</p>}
          {filteredWords.map((w) => (
            <div key={w.id} className="rounded-2xl bg-mist px-3 py-2 flex items-start justify-between gap-2">
              <div>
                <p className="text-[15px] font-semibold text-ink">{w.word}</p>
                {w.meaning && <p className="text-[13px] text-ink">{w.meaning}</p>}
              </div>
              <button onClick={() => deleteWord(w.id)} className="text-bad shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <MistakeBank />
    </div>
  );
}
