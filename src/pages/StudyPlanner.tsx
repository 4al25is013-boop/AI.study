import { useState, useEffect } from 'react';
import {
  CalendarDays, Loader2, Plus, Clock, Check, Trash2,
  BookOpen, RotateCcw, FileQuestion, Brain,
} from 'lucide-react';
import type { Topic, StudySession } from '@/lib/types';
import {
  fetchStudySessions, createStudySession, completeStudySession, deleteStudySession,
} from '@/lib/db';

interface Props {
  topics: Topic[];
  onRefresh: () => void;
}

const SESSION_TYPES = [
  { type: 'learn' as const, label: 'Learn', icon: BookOpen, color: 'sky' },
  { type: 'revise' as const, label: 'Revise', icon: RotateCcw, color: 'amber' },
  { type: 'quiz' as const, label: 'Quiz', icon: FileQuestion, color: 'violet' },
  { type: 'recall' as const, label: 'Recall', icon: Brain, color: 'emerald' },
];

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
}

function isToday(date: string): boolean {
  const d = new Date(date);
  const today = new Date();
  return d.toDateString() === today.toDateString();
}

function isPast(date: string): boolean {
  const d = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}

export default function StudyPlanner({ topics, onRefresh }: Props) {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formTopic, setFormTopic] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formDuration, setFormDuration] = useState(30);
  const [formType, setFormType] = useState<StudySession['session_type']>('learn');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSessions();
  }, [topics.length]);

  const loadSessions = async () => {
    try {
      setSessions(await fetchStudySessions());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formTopic || !formDate) return;
    setSaving(true);
    try {
      await createStudySession(formTopic, formDate, formDuration, formType);
      setSessions(await fetchStudySessions());
      setShowForm(false);
      setFormTopic('');
      setFormDate('');
      setFormDuration(30);
      setFormType('learn');
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id: string) => {
    try {
      await completeStudySession(id);
      setSessions(await fetchStudySessions());
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteStudySession(id);
      setSessions(await fetchStudySessions());
    } catch (e) {
      console.error(e);
    }
  };

  // Group sessions by date
  const grouped = sessions.reduce((acc, s) => {
    (acc[s.planned_date] ??= []).push(s);
    return acc;
  }, {} as Record<string, StudySession[]>);

  const sortedDates = Object.keys(grouped).sort();
  const upcoming = sortedDates.filter((d) => !isPast(d) || isToday(d));
  const past = sortedDates.filter((d) => isPast(d) && !isToday(d)).reverse();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-20">
        <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-emerald-500" />
            Study Planner
          </h1>
          <p className="text-slate-500 text-sm mt-1">Create a study schedule based on your topics and available time</p>
        </div>
        {topics.length > 0 && (
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Session
          </button>
        )}
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <CalendarDays className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material first, then plan your study sessions.</p>
        </div>
      ) : sessions.length === 0 && !showForm ? (
        <div className="card p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-sky-100 flex items-center justify-center mx-auto mb-4">
            <CalendarDays className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="font-semibold text-slate-700 text-lg">Plan your study schedule</h3>
          <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
            Create study sessions for each topic. Mix learning, revision, quizzes, and recall
            for the best results.
          </p>
          <button onClick={() => setShowForm(true)} className="btn-primary mt-5 mx-auto flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Create Your First Session
          </button>
        </div>
      ) : (
        <>
          {/* Session form */}
          {showForm && (
            <div className="card p-5 animate-fade-in">
              <h3 className="font-semibold text-slate-800 mb-4">New Study Session</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Topic</label>
                  <select value={formTopic} onChange={(e) => setFormTopic(e.target.value)} className="input-field">
                    <option value="">Select a topic...</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Date</label>
                  <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label">Duration (minutes)</label>
                  <input
                    type="number"
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    min={10}
                    max={180}
                    step={10}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Session Type</label>
                  <div className="grid grid-cols-4 gap-2">
                    {SESSION_TYPES.map(({ type, label, icon: Icon, color }) => {
                      const colors: Record<string, string> = {
                        sky: formType === type ? 'bg-sky-500 text-white border-sky-500' : 'border-slate-200 text-slate-500 hover:bg-sky-50',
                        amber: formType === type ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-200 text-slate-500 hover:bg-amber-50',
                        violet: formType === type ? 'bg-violet-500 text-white border-violet-500' : 'border-slate-200 text-slate-500 hover:bg-violet-50',
                        emerald: formType === type ? 'bg-emerald-500 text-white border-emerald-500' : 'border-slate-200 text-slate-500 hover:bg-emerald-50',
                      };
                      return (
                        <button
                          key={type}
                          onClick={() => setFormType(type)}
                          className={`flex flex-col items-center gap-1 py-2 rounded-lg border-2 transition-all ${colors[color]}`}
                        >
                          <Icon className="w-4 h-4" />
                          <span className="text-[10px] font-medium">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-5">
                <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
                <button onClick={handleCreate} disabled={!formTopic || !formDate || saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Add Session'}
                </button>
              </div>
            </div>
          )}

          {/* Upcoming sessions */}
          {upcoming.length > 0 && (
            <div>
              <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wider mb-3">Upcoming</h2>
              <div className="space-y-3">
                {upcoming.map((date) => (
                  <SessionGroup
                    key={date}
                    date={date}
                    sessions={grouped[date]}
                    topics={topics}
                    onComplete={handleComplete}
                    onDelete={handleDelete}
                    highlight={isToday(date)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Past sessions */}
          {past.length > 0 && (
            <div>
              <h2 className="font-semibold text-slate-400 text-sm uppercase tracking-wider mb-3">Past</h2>
              <div className="space-y-3 opacity-60">
                {past.slice(0, 5).map((date) => (
                  <SessionGroup
                    key={date}
                    date={date}
                    sessions={grouped[date]}
                    topics={topics}
                    onComplete={handleComplete}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SessionGroup({
  date, sessions, topics, onComplete, onDelete, highlight,
}: {
  date: string;
  sessions: StudySession[];
  topics: Topic[];
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
  highlight?: boolean;
}) {
  return (
    <div className={`card p-4 ${highlight ? 'ring-2 ring-emerald-200' : ''}`}>
      <div className="flex items-center gap-2 mb-3">
        <CalendarDays className="w-4 h-4 text-slate-400" />
        <span className="text-sm font-semibold text-slate-700">
          {formatDate(date)}
          {highlight && <span className="ml-2 badge bg-emerald-100 text-emerald-700">Today</span>}
        </span>
      </div>
      <div className="space-y-2">
        {sessions.map((s) => {
          const topic = topics.find((t) => t.id === s.topic_id);
          const typeInfo = SESSION_TYPES.find((st) => st.type === s.session_type);
          const Icon = typeInfo?.icon ?? BookOpen;
          const colors: Record<string, string> = {
            sky: 'bg-sky-50 text-sky-600',
            amber: 'bg-amber-50 text-amber-600',
            violet: 'bg-violet-50 text-violet-600',
            emerald: 'bg-emerald-50 text-emerald-600',
          };
          return (
            <div
              key={s.id}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all
                ${s.completed ? 'bg-slate-50 border-slate-100' : 'bg-white border-slate-200'}`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${colors[typeInfo?.color ?? 'sky']}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${s.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                  {topic?.title ?? 'Unknown topic'}
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Clock className="w-3 h-3" />
                  {s.duration_minutes} min • {typeInfo?.label}
                </div>
              </div>
              {!s.completed && (
                <button
                  onClick={() => onComplete(s.id)}
                  className="p-2 rounded-lg text-emerald-500 hover:bg-emerald-50"
                  title="Mark complete"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => onDelete(s.id)}
                className="p-2 rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
