import { useState, useEffect } from 'react';
import { FileText, Loader2, Trash2, Download, File, Image as ImageIcon, AlertCircle, ExternalLink } from 'lucide-react';
import type { Topic, Document as Doc } from '@/lib/types';
import { fetchDocuments, deleteDocument, getDocumentUrl } from '@/lib/db';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatType(type: string): string {
  if (type === 'application/pdf') return 'PDF';
  if (type.startsWith('image/')) return 'Image';
  if (type.startsWith('text/')) return 'Text';
  return 'File';
}

export default function Documents({ topics, selectedTopic, onSelectTopic }: Props) {
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [allDocuments, setAllDocuments] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Doc | null>(null);

  useEffect(() => {
    loadAllDocuments();
  }, [topics.length]);

  useEffect(() => {
    if (selectedTopic) {
      loadDocuments(selectedTopic.id);
    } else {
      setDocuments([]);
    }
  }, [selectedTopic?.id]);

  const loadAllDocuments = async () => {
    try {
      setAllDocuments(await fetchDocuments());
    } catch (e) {
      console.error(e);
    }
  };

  const loadDocuments = async (topicId: string) => {
    setLoading(true);
    try {
      setDocuments(await fetchDocuments(topicId));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (doc: Doc) => {
    try {
      await deleteDocument(doc.id, doc.storage_path);
      if (selectedTopic) setDocuments(await fetchDocuments(selectedTopic.id));
      setAllDocuments(await fetchDocuments());
      setConfirmDelete(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpen = (doc: Doc) => {
    const url = getDocumentUrl(doc.storage_path);
    window.open(url, '_blank');
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <FileText className="w-6 h-6 text-sky-500" />
          My Documents
        </h1>
        <p className="text-slate-500 text-sm mt-1">View, open, and manage your uploaded study files</p>
      </div>

      {topics.length === 0 ? (
        <div className="card p-10 text-center">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Add study material to see your uploaded documents here.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

          <div>
            {!selectedTopic ? (
              <div className="card p-10 text-center">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Select a topic to view its documents, or see all documents below.</p>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">
                    {documents.length} document{documents.length !== 1 ? 's' : ''} in this topic
                  </p>
                </div>

                {documents.length === 0 ? (
                  <div className="card p-10 text-center">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">
                      No documents uploaded for this topic yet. When you upload a file while adding study material, it will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => {
                      const topic = topics.find((t) => t.id === doc.topic_id);
                      const isPdf = doc.file_type === 'application/pdf';
                      const isImage = doc.file_type.startsWith('image/');
                      return (
                        <div key={doc.id} className="card p-4 flex items-center gap-4 hover:shadow-md transition-shadow animate-slide-in">
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0
                            ${isPdf ? 'bg-red-50 text-red-500' : isImage ? 'bg-sky-50 text-sky-500' : 'bg-slate-100 text-slate-400'}`}>
                            {isPdf ? <FileText className="w-5 h-5" /> : isImage ? <ImageIcon className="w-5 h-5" /> : <File className="w-5 h-5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-700 truncate">{doc.file_name}</p>
                            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                              <span>{formatType(doc.file_type)}</span>
                              <span>·</span>
                              <span>{formatSize(doc.file_size)}</span>
                              <span>·</span>
                              <span>{doc.word_count.toLocaleString()} words</span>
                              {topic && (
                                <>
                                  <span>·</span>
                                  <span className="truncate">{topic.title}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleOpen(doc)}
                              className="p-2 rounded-lg text-slate-400 hover:bg-sky-50 hover:text-sky-600 transition-all"
                              title="Open file"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setConfirmDelete(doc)}
                              className="p-2 rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500 transition-all"
                              title="Delete file"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="card p-6 max-w-sm w-full">
            <h3 className="font-semibold text-slate-800 text-lg">Delete "{confirmDelete.file_name}"?</h3>
            <p className="text-sm text-slate-500 mt-2">
              This will permanently remove the file from storage. The study material text already saved to this topic will remain.
            </p>
            <div className="flex justify-end gap-3 mt-5">
              <button onClick={() => setConfirmDelete(null)} className="btn-secondary">Cancel</button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="px-4 py-2 rounded-lg bg-red-500 text-white font-medium text-sm hover:bg-red-600 active:scale-95"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
