import { useState, useEffect } from 'react';
import { StickyNote, Loader2, Plus, Trash2, FileText, AlertCircle } from 'lucide-react';
import type { Topic, Note } from '@/lib/types';
import { generateNotesAI } from '@/lib/ai';
import { generateNotes } from '@/lib/textEngine';
import { fetchNotes, saveNote, deleteNote } from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
}

export default function Notes({ topics, selectedTopic, onSelectTopic }: Props) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedTopic) {
      loadNotes(selectedTopic.id);
    } else {
      setNotes([]);
    }
  }, [selectedTopic?.id]);

  const loadNotes = async (topicId: string) => {
    setLoading(true);
    try {
      setNotes(await fetchNotes(topicId));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedTopic) return;
    setGenerating(true);
    setError(null);
    try {
      let bullets: string[];
      try {
        bullets = await generateNotesAI(selectedTopic.title, selectedTopic.content);
        if (bullets.length === 0) bullets = generateNotes(selectedTopic.content);
      } catch {
        bullets = generateNotes(selectedTopic.content);
        setError('AI is unavailable — showing basic notes from your study material.');
      }
      const content = bullets.map((b) => `- ${b}`).join('\n');
      await saveNote(selectedTopic.id, content);
      setNotes(await fetchNotes(selectedTopic.id));
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNote(id);
      if (selectedTopic) setNotes(await fetchNotes(selectedTopic.id));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <StickyNote className="w-6 h-6 text-amber-500" />
          Revision Notes
        </h1>
        <p className="text-slate-500 text-sm mt-1">Short, focused notes generated from your study material</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <StickyNote className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to generate notes.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <StickyNote className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to view or generate notes.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Generate button */}
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">{notes.length} note{notes.length !== 1 ? 's' : ''} saved</p>
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="btn-primary flex items-center gap-2"
                  >
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {generating ? 'Generating...' : 'Generate Notes'}
                  </button>
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 animate-fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {error}
                  </div>
                )}

                {loading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                  </div>
                ) : notes.length === 0 ? (
                  <div className="card p-10 text-center">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">No notes yet. Click "Generate Notes" to create revision notes from this topic.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notes.map((note, i) => (
                      <div key={note.id} className="card p-5 animate-slide-in" style={{ animationDelay: `${i * 50}ms` }}>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center">
                              <StickyNote className="w-3.5 h-3.5 text-amber-500" />
                            </div>
                            <span className="text-xs text-slate-400">
                              {new Date(note.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          </div>
                          <button
                            onClick={() => handleDelete(note.id)}
                            className="p-1.5 rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                          {note.content}
                        </div>
                      </div>
                    ))}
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
