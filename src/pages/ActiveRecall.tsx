import { useState, useEffect } from 'react';
import { Brain, Loader2, Check, X, RotateCcw, Trophy, AlertCircle } from 'lucide-react';
import type { Topic } from '@/lib/types';
import { generateRecallPromptsAI } from '@/lib/ai';
import { generateRecallPrompts } from '@/lib/textEngine';
import { saveRecallResult, updateTopicReview } from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
  onRefresh: () => void;
}

type Phase = 'intro' | 'prompt' | 'reveal' | 'result';

export default function ActiveRecall({ topics, selectedTopic, onSelectTopic, onRefresh }: Props) {
  const [prompts, setPrompts] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [correctCount, setCorrectCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPrompts([]);
    setPhase('intro');
    setCurrentIdx(0);
    setCorrectCount(0);
  }, [selectedTopic?.id]);

  const handleStart = async () => {
    if (!selectedTopic) return;
    setLoading(true);
    setError(null);
    try {
      let p: string[];
      try {
        p = await generateRecallPromptsAI(selectedTopic.title, selectedTopic.content);
        if (p.length === 0) p = generateRecallPrompts(selectedTopic.content, 5);
      } catch {
        p = generateRecallPrompts(selectedTopic.content, 5);
        setError('AI is unavailable — showing basic recall prompts.');
      }
      setPrompts(p);
      setPhase('prompt');
      setCurrentIdx(0);
      setCorrectCount(0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (correct: boolean) => {
    if (correct) setCorrectCount((c) => c + 1);
    setPhase('reveal');
  };

  const handleNext = async () => {
    if (currentIdx + 1 >= prompts.length) {
      // Session complete
      const finalCorrect = correctCount;
      const total = prompts.length;
      const quality = Math.round((finalCorrect / total) * 5);

      if (selectedTopic) {
        try {
          await saveRecallResult(selectedTopic.id, finalCorrect, total);
          await updateTopicReview(selectedTopic.id, quality, {
            ease_factor: selectedTopic.ease_factor,
            review_interval_days: selectedTopic.review_interval_days,
            times_reviewed: selectedTopic.times_reviewed,
          });
          onRefresh();
        } catch (e) {
          console.error(e);
        }
      }
      setPhase('result');
    } else {
      setCurrentIdx((i) => i + 1);
      setPhase('prompt');
    }
  };

  const handleRestart = () => {
    setPhase('intro');
    setCurrentIdx(0);
    setCorrectCount(0);
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Brain className="w-6 h-6 text-amber-500" />
          Active Recall
        </h1>
        <p className="text-slate-500 text-sm mt-1">Test your memory — the best way to remember what you've learned</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <Brain className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to practice active recall.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <Brain className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to start a recall session.</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
              </div>
            ) : phase === 'intro' ? (
              <div className="card p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mx-auto mb-4">
                  <Brain className="w-8 h-8 text-amber-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-800">Ready to test your memory?</h2>
                <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                  I'll show you {5} prompts about "{selectedTopic.title}". Try to recall the answer from memory,
                  then check if you got it right. This strengthens your long-term memory.
                </p>
                <button onClick={handleStart} className="btn-primary mt-6 mx-auto flex items-center gap-2">
                  <Brain className="w-4 h-4" />
                  Start Recall Session
                </button>
              </div>
            ) : phase === 'result' ? (
              <div className="card p-8 text-center animate-fade-in">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4
                  ${correctCount >= prompts.length * 0.7
                    ? 'bg-emerald-100'
                    : 'bg-amber-100'}`}>
                  <Trophy className={`w-8 h-8 ${correctCount >= prompts.length * 0.7 ? 'text-emerald-600' : 'text-amber-600'}`} />
                </div>
                <h2 className="text-2xl font-bold text-slate-800">
                  {correctCount} / {prompts.length} Correct
                </h2>
                <p className="text-slate-500 text-sm mt-2">
                  {correctCount >= prompts.length * 0.8
                    ? 'Excellent! You have a strong grasp of this topic.'
                    : correctCount >= prompts.length * 0.5
                    ? 'Good effort! Review the material and try again.'
                    : 'Keep practicing — revision is key to remembering.'}
                </p>
                <div className="flex justify-center gap-3 mt-6">
                  <button onClick={handleRestart} className="btn-secondary flex items-center gap-2">
                    <RotateCcw className="w-4 h-4" />
                    Try Again
                  </button>
                </div>
              </div>
            ) : prompts.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="text-slate-500 text-sm">
                  I couldn't generate recall prompts from this material. Try adding more detailed content.
                </p>
              </div>
            ) : (
              <div className="card p-6">
                {/* Progress bar */}
                <div className="flex items-center justify-between mb-5">
                  <span className="text-sm font-medium text-slate-500">
                    Prompt {currentIdx + 1} of {prompts.length}
                  </span>
                  <span className="text-sm font-medium text-amber-600">
                    {correctCount} correct
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full mb-6 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-300"
                    style={{ width: `${((currentIdx) / prompts.length) * 100}%` }}
                  />
                </div>

                {/* Prompt */}
                <div className="bg-amber-50/50 rounded-xl p-5 mb-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Brain className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-semibold text-amber-600 uppercase tracking-wider">Recall Prompt</span>
                  </div>
                  <p className="text-slate-700 text-lg font-medium leading-relaxed">
                    {prompts[currentIdx]}
                  </p>
                </div>

                {phase === 'prompt' ? (
                  <div>
                    <p className="text-sm text-slate-500 text-center mb-4">
                      Think about the answer, then click below to check
                    </p>
                    <button
                      onClick={() => setPhase('reveal')}
                      className="btn-primary w-full flex items-center justify-center gap-2"
                    >
                      Reveal Answer Check
                    </button>
                  </div>
                ) : (
                  <div className="animate-fade-in">
                    <div className="bg-slate-50 rounded-xl p-4 mb-5">
                      <p className="text-sm text-slate-500 mb-1">How did you do?</p>
                      <p className="text-sm text-slate-600">
                        Compare your recalled answer with the study material. Be honest —
                        it helps schedule your next review accurately.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleAnswer(true)}
                        className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 text-emerald-700
                          font-medium text-sm border border-emerald-200 hover:bg-emerald-100 active:scale-95 transition-all"
                      >
                        <Check className="w-5 h-5" />
                        I Got It Right
                      </button>
                      <button
                        onClick={() => handleAnswer(false)}
                        className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-50 text-red-600
                          font-medium text-sm border border-red-200 hover:bg-red-100 active:scale-95 transition-all"
                      >
                        <X className="w-5 h-5" />
                        I Forgot It
                      </button>
                    </div>
                    <button
                      onClick={handleNext}
                      className="btn-secondary w-full mt-3"
                    >
                      {currentIdx + 1 >= prompts.length ? 'See Results' : 'Next Prompt'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
