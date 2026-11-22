import { useState, useEffect } from 'react';
import { FileQuestion, Loader2, Check, X, RotateCcw, Trophy, ChevronRight, AlertCircle, Lightbulb } from 'lucide-react';
import type { Topic, QuizQuestionExplain } from '@/lib/types';
import { generateQuizAI } from '@/lib/ai';
import { generateQuiz } from '@/lib/textEngine';
import { saveQuizResult, updateTopicReview } from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
  onRefresh: () => void;
}

type Phase = 'intro' | 'quiz' | 'result';

export default function Quizzes({ topics, selectedTopic, onSelectTopic, onRefresh }: Props) {
  const [questions, setQuestions] = useState<QuizQuestionExplain[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [loading, setLoading] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuestions([]);
    setPhase('intro');
    setCurrentIdx(0);
    setSelectedAnswers([]);
    setShowFeedback(false);
  }, [selectedTopic?.id]);

  const handleStart = async () => {
    if (!selectedTopic) return;
    setLoading(true);
    setError(null);
    try {
      let q: QuizQuestionExplain[];
      try {
        q = await generateQuizAI(selectedTopic.title, selectedTopic.content);
        if (q.length === 0) q = generateQuiz(selectedTopic.content, 5).map((qq) => ({ ...qq, explanation: '' }));
      } catch {
        q = generateQuiz(selectedTopic.content, 5).map((qq) => ({ ...qq, explanation: '' }));
        setError('AI is unavailable — showing basic quiz questions.');
      }
      setQuestions(q);
      setPhase('quiz');
      setCurrentIdx(0);
      setSelectedAnswers([]);
      setShowFeedback(false);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (optionIdx: number) => {
    if (showFeedback) return;
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[currentIdx] = optionIdx;
      return next;
    });
    setShowFeedback(true);
  };

  const handleNext = async () => {
    if (currentIdx + 1 >= questions.length) {
      // Calculate score
      const score = selectedAnswers.reduce((sum, ans, i) =>
        sum + (ans === questions[i].correctIndex ? 1 : 0), 0);
      const total = questions.length;
      const quality = Math.round((score / total) * 5);

      if (selectedTopic) {
        try {
          const answers = questions.map((q, i) => ({
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            selectedIndex: selectedAnswers[i] ?? -1,
            isCorrect: selectedAnswers[i] === q.correctIndex,
          }));
          await saveQuizResult(selectedTopic.id, score, total, answers);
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
      setShowFeedback(false);
    }
  };

  const handleRestart = () => {
    setPhase('intro');
    setCurrentIdx(0);
    setSelectedAnswers([]);
    setShowFeedback(false);
  };

  const score = selectedAnswers.reduce((sum, ans, i) =>
    sum + (ans === questions[i]?.correctIndex ? 1 : 0), 0);

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <FileQuestion className="w-6 h-6 text-violet-500" />
          Quizzes
        </h1>
        <p className="text-slate-500 text-sm mt-1">Test your knowledge with topic-wise questions</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <FileQuestion className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to take quizzes.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <FileQuestion className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to take a quiz.</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
              </div>
            ) : error && phase === 'intro' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 animate-fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {error}
                </div>
                <div className="card p-8 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-sky-100 flex items-center justify-center mx-auto mb-4">
                    <FileQuestion className="w-8 h-8 text-violet-600" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-800">Quiz: {selectedTopic.title}</h2>
                  <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                    5 multiple-choice questions generated from your study material.
                    Choose the best answer for each question.
                  </p>
                  <button onClick={handleStart} className="btn-primary mt-6 mx-auto flex items-center gap-2">
                    <FileQuestion className="w-4 h-4" />
                    Start Quiz
                  </button>
                </div>
              </div>
            ) : phase === 'intro' ? (
              <div className="card p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-sky-100 flex items-center justify-center mx-auto mb-4">
                  <FileQuestion className="w-8 h-8 text-violet-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-800">Quiz: {selectedTopic.title}</h2>
                <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                  5 multiple-choice questions generated from your study material.
                  Choose the best answer for each question.
                </p>
                <button onClick={handleStart} className="btn-primary mt-6 mx-auto flex items-center gap-2">
                  <FileQuestion className="w-4 h-4" />
                  Start Quiz
                </button>
              </div>
            ) : phase === 'result' ? (
              <div className="card p-8 text-center animate-fade-in">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4
                  ${score >= questions.length * 0.7 ? 'bg-emerald-100' : 'bg-amber-100'}`}>
                  <Trophy className={`w-8 h-8 ${score >= questions.length * 0.7 ? 'text-emerald-600' : 'text-amber-600'}`} />
                </div>
                <h2 className="text-2xl font-bold text-slate-800">
                  {score} / {questions.length}
                </h2>
                <p className="text-slate-500 text-sm mt-2">
                  {score === questions.length
                    ? "Perfect score! You've mastered this topic."
                    : score >= questions.length * 0.7
                    ? 'Great job! You know this topic well.'
                    : "Keep studying — you'll get there with practice."}
                </p>

                {/* Answer review */}
                <div className="text-left mt-6 space-y-3">
                  {questions.map((q, i) => {
                    const userAns = selectedAnswers[i] ?? -1;
                    const isCorrect = userAns === q.correctIndex;
                    return (
                      <div key={i} className={`p-4 rounded-xl border ${isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-red-50/50 border-red-200'}`}>
                        <div className="flex items-start gap-2">
                          {isCorrect
                            ? <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                            : <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-700">{q.question}</p>
                            <p className="text-xs text-emerald-600 mt-1">Correct: {q.options[q.correctIndex]}</p>
                            {!isCorrect && userAns >= 0 && (
                              <p className="text-xs text-red-500 mt-0.5">Your answer: {q.options[userAns]}</p>
                            )}
                            {q.explanation && (
                              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed border-t border-slate-200/60 pt-1.5">{q.explanation}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button onClick={handleRestart} className="btn-secondary mt-6 mx-auto flex items-center gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Take Another Quiz
                </button>
              </div>
            ) : questions.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="text-slate-500 text-sm">
                  I couldn't generate quiz questions from this material. Try adding more detailed content.
                </p>
              </div>
            ) : (
              <div className="card p-6">
                {/* Progress */}
                <div className="flex items-center justify-between mb-5">
                  <span className="text-sm font-medium text-slate-500">
                    Question {currentIdx + 1} of {questions.length}
                  </span>
                  <span className="text-sm font-medium text-violet-600">
                    Score: {score}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full mb-6 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-400 to-sky-500 rounded-full transition-all duration-300"
                    style={{ width: `${(currentIdx / questions.length) * 100}%` }}
                  />
                </div>

                {/* Question */}
                <h3 className="text-lg font-semibold text-slate-800 mb-4 leading-relaxed">
                  {questions[currentIdx].question}
                </h3>

                {/* Options */}
                <div className="space-y-2.5">
                  {questions[currentIdx].options.map((opt, i) => {
                    const isSelected = selectedAnswers[currentIdx] === i;
                    const isCorrect = i === questions[currentIdx].correctIndex;
                    let style = 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300';

                    if (showFeedback) {
                      if (isCorrect) {
                        style = 'border-emerald-300 bg-emerald-50';
                      } else if (isSelected) {
                        style = 'border-red-300 bg-red-50';
                      } else {
                        style = 'border-slate-200 bg-white opacity-60';
                      }
                    } else if (isSelected) {
                      style = 'border-violet-300 bg-violet-50';
                    }

                    return (
                      <button
                        key={i}
                        onClick={() => handleSelect(i)}
                        disabled={showFeedback}
                        className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all flex items-center justify-between gap-3 ${style}`}
                      >
                        <span className="text-sm text-slate-700 font-medium">{opt}</span>
                        {showFeedback && isCorrect && <Check className="w-5 h-5 text-emerald-600 shrink-0" />}
                        {showFeedback && isSelected && !isCorrect && <X className="w-5 h-5 text-red-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {showFeedback && (
                  <>
                    {questions[currentIdx].explanation && (
                      <div className="mt-4 p-4 rounded-xl bg-sky-50 border border-sky-100 animate-fade-in">
                        <div className="flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                          <p className="text-sm text-slate-600 leading-relaxed">{questions[currentIdx].explanation}</p>
                        </div>
                      </div>
                    )}
                    <button
                      onClick={handleNext}
                      className="btn-primary w-full mt-5 flex items-center justify-center gap-2 animate-fade-in"
                    >
                      {currentIdx + 1 >= questions.length ? 'See Results' : 'Next Question'}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
