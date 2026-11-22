import { useState, useEffect } from 'react';
import { BarChart3, Loader2, TrendingUp, Award, Clock, Target } from 'lucide-react';
import type { Topic } from '@/lib/types';
import { fetchStats, fetchQuizResults, fetchRecallResults } from '@/lib/db';
import { daysUntilReview } from '@/lib/spacedRepetition';

interface Props {
  topics: Topic[];
  onRefresh: () => void;
}

interface Stats {
  totalTopics: number;
  mastered: number;
  dueForReview: number;
  quizzesTaken: number;
  avgQuizScore: number;
  recallSessions: number;
}

interface QuizResultData {
  id: string;
  topic_id: string;
  score: number;
  total: number;
  created_at: string;
}

interface RecallData {
  id: string;
  topic_id: string;
  correct: number;
  total: number;
  created_at: string;
}

export default function Progress({ topics }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [quizResults, setQuizResults] = useState<QuizResultData[]>([]);
  const [recallResults, setRecallResults] = useState<RecallData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [topics.length]);

  const loadData = async () => {
    try {
      const s = await fetchStats();
      setStats(s);
      // Fetch all quiz/recall results across topics
      const allQuiz: QuizResultData[] = [];
      const allRecall: RecallData[] = [];
      for (const t of topics) {
        const q = await fetchQuizResults(t.id);
        allQuiz.push(...(q as QuizResultData[]));
        const r = await fetchRecallResults(t.id);
        allRecall.push(...(r as RecallData[]));
      }
      allQuiz.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      allRecall.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setQuizResults(allQuiz);
      setRecallResults(allRecall);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-20">
        <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
      </div>
    );
  }

  const masteryLevels = topics.map((t) => t.mastery_level);
  const avgMastery = topics.length > 0
    ? Math.round((masteryLevels.reduce((a, b) => a + b, 0) / topics.length) * 20)
    : 0;

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fade-in">
      <div className="mb-2">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-sky-500" />
          Progress Tracking
        </h1>
        <p className="text-slate-500 text-sm mt-1">See what you've learned and what needs revision</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to track your progress.</p>
        </div>
      ) : (
        <>
          {/* Overview stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <ProgressStat icon={Target} label="Overall Mastery" value={`${avgMastery}%`} color="sky" />
            <ProgressStat icon={Award} label="Topics Mastered" value={`${stats?.mastered ?? 0}/${stats?.totalTopics ?? 0}`} color="emerald" />
            <ProgressStat icon={TrendingUp} label="Avg Quiz Score" value={`${stats?.avgQuizScore ?? 0}%`} color="violet" />
            <ProgressStat icon={Clock} label="Recall Sessions" value={stats?.recallSessions ?? 0} color="amber" />
          </div>

          {/* Topic mastery breakdown */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-800 mb-4">Topic Mastery</h2>
            <div className="space-y-3">
              {topics.map((t) => (
                <div key={t.id}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-700">{t.title}</span>
                      <StatusBadge status={t.status} />
                    </div>
                    <span className="text-xs text-slate-400">
                      {t.mastery_level * 20}% • {t.times_reviewed} reviews
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500
                        ${t.status === 'mastered' ? 'bg-emerald-500'
                          : t.status === 'practicing' ? 'bg-sky-500'
                          : 'bg-amber-400'}`}
                      style={{ width: `${t.mastery_level * 20}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Next review: {daysUntilReview(t.next_review_at) <= 0
                      ? 'Due now'
                      : daysUntilReview(t.next_review_at) === 1
                      ? 'Tomorrow'
                      : `In ${daysUntilReview(t.next_review_at)} days`}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Recent activity */}
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Recent quizzes */}
            <div className="card p-5">
              <h2 className="font-semibold text-slate-800 mb-4">Recent Quiz Results</h2>
              {quizResults.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">No quizzes taken yet</p>
              ) : (
                <div className="space-y-2">
                  {quizResults.slice(0, 5).map((q) => {
                    const topic = topics.find((t) => t.id === q.topic_id);
                    const pct = Math.round((q.score / q.total) * 100);
                    return (
                      <div key={q.id} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-50">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{topic?.title ?? 'Unknown'}</p>
                          <p className="text-xs text-slate-400">{new Date(q.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</p>
                        </div>
                        <span className={`text-sm font-bold ${pct >= 70 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {q.score}/{q.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent recall sessions */}
            <div className="card p-5">
              <h2 className="font-semibold text-slate-800 mb-4">Recent Recall Sessions</h2>
              {recallResults.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">No recall sessions yet</p>
              ) : (
                <div className="space-y-2">
                  {recallResults.slice(0, 5).map((r) => {
                    const topic = topics.find((t) => t.id === r.topic_id);
                    const pct = Math.round((r.correct / r.total) * 100);
                    return (
                      <div key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-50">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{topic?.title ?? 'Unknown'}</p>
                          <p className="text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</p>
                        </div>
                        <span className={`text-sm font-bold ${pct >= 70 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {r.correct}/{r.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ProgressStat({
  icon: Icon, label, value, color,
}: {
  icon: typeof BarChart3; label: string; value: string | number; color: string;
}) {
  const colors: Record<string, string> = {
    sky: 'bg-sky-50 text-sky-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    violet: 'bg-violet-50 text-violet-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="card p-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${colors[color]}`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: Topic['status'] }) {
  const styles = {
    learning: 'bg-amber-100 text-amber-700',
    practicing: 'bg-sky-100 text-sky-700',
    mastered: 'bg-emerald-100 text-emerald-700',
  };
  const labels = {
    learning: 'Learning',
    practicing: 'Practicing',
    mastered: 'Mastered',
  };
  return <span className={`badge ${styles[status]}`}>{labels[status]}</span>;
}
