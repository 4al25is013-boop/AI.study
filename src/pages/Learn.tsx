import { useState, useEffect } from 'react';
import { BookOpen, Loader2, Lightbulb, Trash2, AlertCircle } from 'lucide-react';
import type { Topic } from '@/lib/types';
import { generateExplanationAI } from '@/lib/ai';
import { generateExplanation, extractKeywords } from '@/lib/textEngine';
import { deleteTopic } from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
  onRefresh: () => void;
}

export default function Learn({ topics, selectedTopic, onSelectTopic, onRefresh }: Props) {
  const [sections, setSections] = useState<{ heading: string; body: string }[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedTopic) {
      setLoading(true);
      setError(null);
      (async () => {
        try {
          const aiSections = await generateExplanationAI(selectedTopic.title, selectedTopic.content);
          setSections(aiSections.length > 0 ? aiSections : generateExplanation(selectedTopic.content));
        } catch {
          setSections(generateExplanation(selectedTopic.content));
          setError('AI is unavailable — showing a basic explanation from your study material.');
        } finally {
          setKeywords(extractKeywords(selectedTopic.content, 10));
          setLoading(false);
        }
      })();
    } else {
      setSections([]);
      setKeywords([]);
      setError(null);
    }
  }, [selectedTopic?.id]);

  const handleDelete = async () => {
    if (!selectedTopic) return;
    try {
      await deleteTopic(selectedTopic.id);
      onRefresh();
      onSelectTopic('');
      setConfirmDelete(false);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-sky-500" />
          Learn
        </h1>
        <p className="text-slate-500 text-sm mt-1">Your study material explained in simple, organized sections</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to start learning.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          {/* Topic list */}
          <div>
            <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />
          </div>

          {/* Content */}
          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to start learning.</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
              </div>
            ) : (
              <div className="space-y-5">
                {/* Topic header */}
                <div className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-800">{selectedTopic.title}</h2>
                      <p className="text-sm text-slate-400 mt-0.5">{selectedTopic.subject}</p>
                    </div>
                    <button
                      onClick={() => setConfirmDelete(true)}
                      className="p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Keywords */}
                  {keywords.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      {keywords.map((kw) => (
                        <span key={kw} className="badge bg-sky-50 text-sky-600 border border-sky-100">
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 animate-fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Explanation sections */}
                {sections.length > 0 ? (
                  <div className="space-y-4">
                    {sections.map((s, i) => (
                      <div key={i} className="card p-5 animate-slide-in" style={{ animationDelay: `${i * 60}ms` }}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-100 to-emerald-100 flex items-center justify-center">
                            <Lightbulb className="w-4 h-4 text-sky-600" />
                          </div>
                          <h3 className="font-semibold text-slate-800">{s.heading}</h3>
                        </div>
                        <p className="text-slate-600 text-sm leading-relaxed">{s.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="card p-8 text-center">
                    <p className="text-slate-500 text-sm">
                      I couldn't extract structured sections from this material.
                      Try adding more detailed content.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && selectedTopic && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 max-w-sm w-full">
            <h3 className="font-semibold text-slate-800 text-lg">Delete "{selectedTopic.title}"?</h3>
            <p className="text-sm text-slate-500 mt-2">
              This will permanently remove the topic and all its notes, quiz results, and recall history.
            </p>
            <div className="flex justify-end gap-3 mt-5">
              <button onClick={() => setConfirmDelete(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleDelete} className="px-4 py-2 rounded-lg bg-red-500 text-white font-medium text-sm hover:bg-red-600 active:scale-95">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
