import { useState, useEffect, useCallback } from 'react';
import {
  Layers, Loader2, Plus, Trash2, ChevronLeft, ChevronRight,
  AlertCircle, Star, Eye, EyeOff,
} from 'lucide-react';
import type { Topic, Flashcard as FlashcardType } from '@/lib/types';
import { generateFlashcardsAI } from '@/lib/ai';
import {
  fetchFlashcards, saveFlashcards, toggleFlashcardDifficult,
  incrementFlashcardReview, deleteFlashcard, deleteAllFlashcards,
} from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
  onRefresh: () => void;
}

type Mode = 'all' | 'difficult';

export default function Flashcards({ topics, selectedTopic, onSelectTopic }: Props) {
  const [cards, setCards] = useState<FlashcardType[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [mode, setMode] = useState<Mode>('all');

  useEffect(() => {
    if (selectedTopic) {
      setLoading(true);
      fetchFlashcards(selectedTopic.id)
        .then(setCards)
        .catch(console.error)
        .finally(() => setLoading(false));
      setCurrentIdx(0);
      setShowAnswer(false);
    } else {
      setCards([]);
    }
    setError(null);
  }, [selectedTopic?.id]);

  const filteredCards = mode === 'difficult' ? cards.filter((c) => c.is_difficult) : cards;
  const currentCard = filteredCards[currentIdx];

  useEffect(() => {
    if (currentIdx >= filteredCards.length && filteredCards.length > 0) {
      setCurrentIdx(0);
      setShowAnswer(false);
    }
  }, [filteredCards.length, currentIdx]);

  const handleGenerate = async () => {
    if (!selectedTopic) return;
    setGenerating(true);
    setError(null);
    try {
      let generated: { question: string; answer: string }[];
      try {
        generated = await generateFlashcardsAI(selectedTopic.title, selectedTopic.content);
      } catch {
        generated = [];
        setError('AI is unavailable. Please check your API key configuration.');
      }
      if (generated.length > 0) {
        await saveFlashcards(selectedTopic.id, generated);
        setCards(await fetchFlashcards(selectedTopic.id));
        setCurrentIdx(0);
        setShowAnswer(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  const handleClearAll = async () => {
    if (!selectedTopic) return;
    try {
      await deleteAllFlashcards(selectedTopic.id);
      setCards([]);
      setCurrentIdx(0);
      setShowAnswer(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleDifficult = async (id: string, current: boolean) => {
    try {
      await toggleFlashcardDifficult(id, !current);
      setCards((prev) => prev.map((c) => (c.id === id ? { ...c, is_difficult: !current } : c)));
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFlashcard(id);
      if (selectedTopic) setCards(await fetchFlashcards(selectedTopic.id));
      if (currentIdx >= cards.length - 1) setCurrentIdx(Math.max(0, currentIdx - 1));
    } catch (e) {
      console.error(e);
    }
  };

  const handleNext = useCallback(() => {
    const card = filteredCards[currentIdx];
    if (card) {
      incrementFlashcardReview(card.id).catch(() => {});
    }
    setShowAnswer(false);
    setCurrentIdx((i) => (i + 1) % Math.max(1, filteredCards.length));
  }, [currentIdx, filteredCards]);

  const handlePrev = () => {
    setShowAnswer(false);
    setCurrentIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
  };

  const allBtnClass = mode === 'all'
    ? 'bg-emerald-500 text-white'
    : 'bg-slate-100 text-slate-600 hover:bg-slate-200';
  const difficultBtnClass = mode === 'difficult'
    ? 'bg-amber-500 text-white'
    : 'bg-slate-100 text-slate-600 hover:bg-slate-200';
  const starBtnClass = currentCard?.is_difficult
    ? 'bg-amber-100 text-amber-700 border border-amber-300'
    : 'bg-slate-100 text-slate-500 hover:bg-amber-50 hover:text-amber-600';

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Layers className="w-6 h-6 text-emerald-500" />
          Flashcards
        </h1>
        <p className="text-slate-500 text-sm mt-1">AI-generated flashcards with revision mode for difficult cards</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to generate flashcards.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to view flashcards.</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Toolbar */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setMode('all'); setCurrentIdx(0); setShowAnswer(false); }}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${allBtnClass}`}
                    >
                      All ({cards.length})
                    </button>
                    <button
                      onClick={() => { setMode('difficult'); setCurrentIdx(0); setShowAnswer(false); }}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${difficultBtnClass}`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      Difficult ({cards.filter((c) => c.is_difficult).length})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {cards.length > 0 && (
                      <button
                        onClick={handleClearAll}
                        className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-500 hover:bg-red-50 hover:text-red-500 transition-all flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clear All
                      </button>
                    )}
                    <button
                      onClick={handleGenerate}
                      disabled={generating}
                      className="btn-primary flex items-center gap-2"
                    >
                      {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      {generating ? 'Generating...' : 'Generate Flashcards'}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 animate-fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {error}
                  </div>
                )}

                {filteredCards.length === 0 ? (
                  <div className="card p-10 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-sky-100 flex items-center justify-center mx-auto mb-4">
                      <Layers className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h3 className="font-semibold text-slate-700 text-lg">
                      {mode === 'difficult' ? 'No difficult cards' : 'No flashcards yet'}
                    </h3>
                    <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
                      {mode === 'difficult'
                        ? 'Mark cards as difficult during revision to focus on them here.'
                        : 'Click "Generate Flashcards" to create AI-powered Q&A cards from your study material.'}
                    </p>
                  </div>
                ) : currentCard ? (
                  <>
                    {/* Progress */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-500">
                        Card {currentIdx + 1} of {filteredCards.length}
                      </span>
                      <span className="text-xs text-slate-400">
                        Reviewed {currentCard.review_count}x
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-sky-500 rounded-full transition-all duration-300"
                        style={{ width: `${((currentIdx + 1) / filteredCards.length) * 100}%` }}
                      />
                    </div>

                    {/* Flashcard */}
                    <div className="relative">
                      <div
                        className="card p-8 min-h-[280px] flex flex-col items-center justify-center text-center cursor-pointer select-none transition-all"
                        onClick={() => setShowAnswer(!showAnswer)}
                      >
                        <div className="flex items-center gap-2 mb-4">
                          {showAnswer ? (
                            <EyeOff className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Eye className="w-4 h-4 text-sky-500" />
                          )}
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {showAnswer ? 'Answer' : 'Question'}
                          </span>
                        </div>
                        <p className="text-lg font-medium text-slate-800 leading-relaxed max-w-lg">
                          {showAnswer ? currentCard.answer : currentCard.question}
                        </p>
                        {!showAnswer && (
                          <p className="text-xs text-slate-400 mt-6">Click card to reveal answer</p>
                        )}
                      </div>

                      {/* Card actions */}
                      <div className="flex items-center justify-center gap-2 mt-4">
                        <button
                          onClick={() => handleToggleDifficult(currentCard.id, currentCard.is_difficult)}
                          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${starBtnClass}`}
                        >
                          <Star className={`w-4 h-4 ${currentCard.is_difficult ? 'fill-amber-500 text-amber-500' : ''}`} />
                          {currentCard.is_difficult ? 'Difficult' : 'Mark Difficult'}
                        </button>
                        <button
                          onClick={() => handleDelete(currentCard.id)}
                          className="px-3 py-2 rounded-lg text-sm font-medium text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all flex items-center gap-1.5"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Navigation */}
                    <div className="flex items-center justify-between">
                      <button onClick={handlePrev} className="btn-secondary flex items-center gap-2">
                        <ChevronLeft className="w-4 h-4" />
                        Previous
                      </button>
                      <button
                        onClick={() => setShowAnswer(!showAnswer)}
                        className="btn-secondary flex items-center gap-2"
                      >
                        {showAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        {showAnswer ? 'Hide' : 'Reveal'}
                      </button>
                      <button onClick={handleNext} className="btn-primary flex items-center gap-2">
                        Next
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
