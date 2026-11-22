import { useState, useEffect } from 'react';
import {
  BookOpen, Brain, FileQuestion, CalendarDays, TrendingUp,
  AlertCircle, Clock, ArrowRight, Sparkles, Loader2, FileText, Layers,
  Trophy, Zap, Target, Flame, MessageCircle, StickyNote,
} from 'lucide-react';
import type { Topic } from '@/lib/types';
import { fetchStats, fetchReminders, dismissReminder, fetchDocuments, fetchQuizResults, fetchRecallResults } from '@/lib/db';
import { isDueForReview, daysUntilReview } from '@/lib/spacedRepetition';

type PageId = 'dashboard' | 'ask' | 'learn' | 'notes' | 'quiz' | 'flashcards' | 'recall' | 'progress' | 'planner' | 'documents' | 'settings';

interface Props {
  topics: Topic[];
  onNavigate: (page: PageId) => void;
  onSelectTopic: (id: string) => void;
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

interface ActivityItem { type: string; topicId: string; detail: string; date: string }
interface DocData { id: string; topic_id: string; file_name: string; file_type: string; file_size: number; created_at: string }
interface ReminderData { id: string; topic_id: string; message: string }

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Dashboard({ topics, onNavigate, onSelectTopic }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [reminders, setReminders] = useState<ReminderData[]>([]);
  const [documents, setDocuments] = useState<DocData[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [topics.length]);

  const loadData = async () => {
    try {
      const [s, r, docs] = await Promise.all([fetchStats(), fetchReminders(), fetchDocuments()]);
      setStats(s);
      setReminders((r as ReminderData[]).filter((rm: ReminderData & { dismissed: boolean }) => !(rm as { dismissed: boolean }).dismissed).slice(0, 3));
      setDocuments((docs as DocData[]).slice(0, 4));

      const items: ActivityItem[] = [];
      for (const t of topics.slice(0, 10)) {
        try {
          const quizzes = await fetchQuizResults(t.id);
          for (const q of quizzes.slice(0, 1)) {
            items.push({ type: 'quiz', topicId: t.id, detail: `Quiz: ${q.score}/${q.total}`, date: q.created_at });
          }
          const recalls = await fetchRecallResults(t.id);
          for (const rc of recalls.slice(0, 1)) {
            items.push({ type: 'recall', topicId: t.id, detail: `Recall: ${rc.correct}/${rc.total}`, date: rc.created_at });
          }
        } catch { /* noop */ }
      }
      for (const d of (docs as DocData[]).slice(0, 3)) {
        items.push({ type: 'document', topicId: d.topic_id, detail: `Uploaded: ${d.file_name}`, date: d.created_at });
      }
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setActivity(items.slice(0, 6));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleDismiss = async (id: string) => {
    try { await dismissReminder(id); setReminders((p) => p.filter((r) => r.id !== id)); } catch (e) { console.error(e); }
  };

  const dueTopics = topics.filter((t) => isDueForReview(t.next_review_at));

  const quickActions = [
    { icon: MessageCircle, label: 'Ask AI Teacher', desc: 'Get instant answers', page: 'ask' as PageId, color: '#6558D3' },
    { icon: StickyNote, label: 'Generate Notes', desc: 'AI revision notes', page: 'notes' as PageId, color: '#6B9BEB' },
    { icon: FileQuestion, label: 'Take a Quiz', desc: 'Test your knowledge', page: 'quiz' as PageId, color: '#F09F0A' },
    { icon: Layers, label: 'Flashcards', desc: 'Smart memory cards', page: 'flashcards' as PageId, color: '#34C759' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-20">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgb(var(--color-primary))' }} />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Welcome + AI intro */}
      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: 'rgb(var(--color-text))' }}>
            Welcome back! 👋
          </h1>
          <p className="text-sm mt-2" style={{ color: 'rgb(var(--color-text-muted))' }}>
            Ready to learn something new today? Your AI teacher is here to help.
          </p>

          {/* Stats grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            <StatCard icon={BookOpen} label="Study Materials" value={stats?.totalTopics ?? 0} onClick={() => onNavigate('learn')} />
            <StatCard icon={Brain} label="Due for Review" value={stats?.dueForReview ?? 0} onClick={() => onNavigate('recall')} />
            <StatCard icon={Trophy} label="Mastered" value={stats?.mastered ?? 0} onClick={() => onNavigate('progress')} />
            <StatCard icon={FileQuestion} label="Quizzes Taken" value={stats?.quizzesTaken ?? 0} onClick={() => onNavigate('quiz')} />
          </div>
        </div>

        {/* AI Teacher intro card */}
        <div
          className="card p-6 flex flex-col justify-between card-hover"
          style={{ background: 'linear-gradient(135deg, rgb(var(--color-primary)) 0%, rgb(var(--color-primary-dark)) 100%)', border: 'none' }}
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-white font-bold text-lg">AI Teacher</h3>
            <p className="text-white/80 text-sm mt-1">
              Ask questions, get explanations, and learn faster with your personal AI tutor.
            </p>
          </div>
          <button
            onClick={() => onNavigate('ask')}
            className="mt-4 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-sm font-medium transition-all active:scale-95"
            style={{ color: 'rgb(var(--color-primary))' }}
          >
            <MessageCircle className="w-4 h-4" />
            Start Chatting
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Reminders */}
      {reminders.length > 0 && (
        <div className="card p-4" style={{ background: 'rgb(255 159 10 / 0.08)', borderColor: 'rgb(255 159 10 / 0.2)' }}>
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4" style={{ color: '#F09F0A' }} />
            <span className="text-sm font-semibold" style={{ color: '#F09F0A' }}>Smart Reminders</span>
          </div>
          <div className="space-y-2">
            {reminders.map((r) => {
              const topic = topics.find((t) => t.id === r.topic_id);
              return (
                <div key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg" style={{ background: 'rgb(var(--color-surface))' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate" style={{ color: 'rgb(var(--color-text))' }}>{r.message}</p>
                    <p className="text-xs" style={{ color: 'rgb(var(--color-text-muted))' }}>{topic?.title ?? 'Unknown'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {topic && <button onClick={() => onSelectTopic(topic.id)} className="text-xs font-medium" style={{ color: 'rgb(var(--color-primary))' }}>Review</button>}
                    <button onClick={() => handleDismiss(r.id)} className="text-xs" style={{ color: 'rgb(var(--color-text-muted))' }}>Dismiss</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div>
        <h2 className="font-semibold text-lg mb-3" style={{ color: 'rgb(var(--color-text))' }}>Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                onClick={() => onNavigate(a.page)}
                className="card p-5 text-left card-hover"
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3" style={{ background: `${a.color}15` }}>
                  <Icon className="w-5 h-5" style={{ color: a.color }} />
                </div>
                <p className="font-semibold text-sm" style={{ color: 'rgb(var(--color-text))' }}>{a.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'rgb(var(--color-text-muted))' }}>{a.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Three column: Progress + Files + Upcoming */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Learning progress */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5" style={{ color: 'rgb(var(--color-primary))' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'rgb(var(--color-text))' }}>Learning Progress</h3>
          </div>
          <div className="space-y-3">
            <ProgressRow icon={Target} label="Avg Quiz Score" value={`${stats?.avgQuizScore ?? 0}%`} max={100} current={stats?.avgQuizScore ?? 0} color="#6558D3" />
            <ProgressRow icon={Trophy} label="Topics Mastered" value={`${stats?.mastered ?? 0}/${stats?.totalTopics ?? 0}`} max={stats?.totalTopics ?? 1} current={stats?.mastered ?? 0} color="#34C759" />
            <ProgressRow icon={Flame} label="Recall Sessions" value={`${stats?.recallSessions ?? 0}`} max={Math.max(10, stats?.recallSessions ?? 1)} current={stats?.recallSessions ?? 0} color="#F09F0A" />
          </div>
          <button onClick={() => onNavigate('progress')} className="btn-ghost w-full mt-4 text-xs">
            View Full Progress <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {/* Recent files */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5" style={{ color: 'rgb(var(--color-secondary))' }} />
              <h3 className="font-semibold text-sm" style={{ color: 'rgb(var(--color-text))' }}>Recent Files</h3>
            </div>
            <button onClick={() => onNavigate('documents')} className="text-xs font-medium" style={{ color: 'rgb(var(--color-primary))' }}>View all</button>
          </div>
          {documents.length > 0 ? (
            <div className="space-y-2">
              {documents.map((d) => {
                const topic = topics.find((t) => t.id === d.topic_id);
                const isPdf = d.file_type === 'application/pdf';
                return (
                  <div key={d.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg" style={{ background: 'rgb(var(--color-surface-2))' }}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: isPdf ? 'rgba(239,68,68,0.1)' : 'rgba(107,155,235,0.1)' }}>
                      <FileText className="w-4 h-4" style={{ color: isPdf ? '#EF4444' : '#6B9BEB' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'rgb(var(--color-text))' }}>{d.file_name}</p>
                      <p className="text-xs" style={{ color: 'rgb(var(--color-text-muted))' }}>{formatSize(d.file_size)} · {topic?.title ?? 'Unknown'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-center py-6" style={{ color: 'rgb(var(--color-text-muted))' }}>No files uploaded yet</p>
          )}
        </div>

        {/* Due for review */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5" style={{ color: '#F09F0A' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'rgb(var(--color-text))' }}>Due for Review</h3>
            {dueTopics.length > 0 && <span className="badge ml-auto" style={{ background: 'rgba(255,159,10,0.15)', color: '#F09F0A' }}>{dueTopics.length}</span>}
          </div>
          {dueTopics.length > 0 ? (
            <div className="space-y-2">
              {dueTopics.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectTopic(t.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg transition-all"
                  style={{ background: 'rgb(var(--color-surface-2))' }}
                >
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-medium truncate" style={{ color: 'rgb(var(--color-text))' }}>{t.title}</p>
                    <p className="text-xs" style={{ color: '#F09F0A' }}>Overdue</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgb(var(--color-text-muted))' }} />
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-center py-6" style={{ color: 'rgb(var(--color-text-muted))' }}>All caught up! 🎉</p>
          )}
        </div>
      </div>

      {/* Recent activity */}
      {activity.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5" style={{ color: 'rgb(var(--color-primary))' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'rgb(var(--color-text))' }}>Recent Activity</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {activity.map((item, i) => {
              const topic = topics.find((t) => t.id === item.topicId);
              const Icon = item.type === 'quiz' ? FileQuestion : item.type === 'recall' ? Brain : FileText;
              const color = item.type === 'quiz' ? '#F09F0A' : item.type === 'recall' ? '#34C759' : '#6B9BEB';
              return (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg" style={{ background: 'rgb(var(--color-surface-2))' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
                    <Icon className="w-4 h-4" style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate" style={{ color: 'rgb(var(--color-text))' }}>{item.detail}</p>
                    <p className="text-xs" style={{ color: 'rgb(var(--color-text-muted))' }}>
                      {topic?.title ?? 'Unknown'} · {new Date(item.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {topics.length === 0 && (
        <div className="card p-12 text-center">
          <div className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgb(var(--color-primary-light))' }}>
            <BookOpen className="w-10 h-10" style={{ color: 'rgb(var(--color-primary))' }} />
          </div>
          <h3 className="font-bold text-xl" style={{ color: 'rgb(var(--color-text))' }}>Start your learning journey</h3>
          <p className="text-sm mt-2 max-w-md mx-auto" style={{ color: 'rgb(var(--color-text-muted))' }}>
            Upload your first study material to unlock AI explanations, notes, quizzes, flashcards, and a personalized revision schedule.
          </p>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, onClick }: { icon: typeof BookOpen; label: string; value: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="card p-4 text-left card-hover">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgb(var(--color-primary-light))' }}>
          <Icon className="w-5 h-5" style={{ color: 'rgb(var(--color-primary))' }} />
        </div>
        <div>
          <p className="text-2xl font-bold" style={{ color: 'rgb(var(--color-text))' }}>{value}</p>
          <p className="text-xs" style={{ color: 'rgb(var(--color-text-muted))' }}>{label}</p>
        </div>
      </div>
    </button>
  );
}

function ProgressRow({ icon: Icon, label, value, max, current, color }: { icon: typeof Target; label: string; value: string; max: number; current: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (current / max) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5" style={{ color }} />
          <span className="text-xs font-medium" style={{ color: 'rgb(var(--color-text))' }}>{label}</span>
        </div>
        <span className="text-xs font-semibold" style={{ color: 'rgb(var(--color-text))' }}>{value}</span>
      </div>
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'rgb(var(--color-surface-2))' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
