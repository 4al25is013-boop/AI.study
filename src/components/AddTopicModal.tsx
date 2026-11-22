import { useState, useRef, useCallback } from 'react';
import { X, BookPlus, Loader2, Upload, FileText, Image as ImageIcon, Check, ScanLine, File as FileIcon, AlertCircle } from 'lucide-react';
import { createTopic } from '@/lib/db';
import { uploadFileToStorage, createDocument } from '@/lib/db';
import type { Topic } from '@/lib/types';
import { recognizeText, extractPdfText, isPdfFile } from '@/lib/ocr';

interface Props {
  onClose: () => void;
  onCreated: (topic: Topic) => void;
}

interface UploadedFile {
  name: string;
  type: string;
  size: number;
  text: string;
  file: File;
}

const ACCEPTED_TEXT_TYPES = [
  'text/plain', 'text/markdown', 'text/csv', 'text/html',
  'application/json', 'text/rtf',
];
const ACCEPTED_EXTENSIONS = ['.txt', '.md', '.csv', '.rtf', '.json', '.html', '.log'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export default function AddTopicModal({ onClose, onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('General');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [parsingFile, setParsingFile] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const combineContent = (manual: string, files: UploadedFile[]) => {
    const parts: string[] = [];
    if (manual.trim()) parts.push(manual.trim());
    for (const f of files) {
      if (f.text.trim()) parts.push(f.text.trim());
    }
    return parts.join('\n\n');
  };

  const allContent = combineContent(content, uploadedFiles);

  const handleSubmit = async () => {
    if (!title.trim() || !allContent.trim()) {
      setError('Please provide a title and some study material (typed or uploaded).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const topic = await createTopic(title.trim(), allContent.trim(), subject.trim() || 'General');

      // Upload files to storage and record documents
      for (const f of uploadedFiles) {
        try {
          const storagePath = `${topic.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          await uploadFileToStorage(f.file, storagePath);
          const wordCount = f.text.trim().split(/\s+/).filter(Boolean).length;
          await createDocument(topic.id, f.name, f.type || 'application/octet-stream', f.size, storagePath, wordCount);
        } catch (e) {
          console.error('Failed to upload file to storage:', e);
        }
      }

      onCreated(topic);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isAcceptedFile = (file: File): boolean => {
    if (ACCEPTED_TEXT_TYPES.includes(file.type)) return true;
    if (file.type.startsWith('image/')) return true;
    if (isPdfFile(file)) return true;
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    return ACCEPTED_EXTENSIONS.includes(ext);
  };

  const parseTextFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.readAsText(file);
    });
  };

  const handleFiles = useCallback(async (fileList: FileList) => {
    setParsingFile(true);
    setProgress(0);
    setError('');
    const newFiles: UploadedFile[] = [];

    for (const file of Array.from(fileList)) {
      if (!isAcceptedFile(file)) {
        setError(`"${file.name}" is not a supported file type. Please use PDF, text files (.txt, .md, .csv, .rtf) or images (.png, .jpg, .jpeg, .webp).`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        setError(`"${file.name}" is too large. Maximum file size is 10MB.`);
        continue;
      }

      try {
        if (isPdfFile(file)) {
          setProgressLabel(`Extracting text from PDF: ${file.name}`);
          setProgress(0);
          const text = await extractPdfText(file, (p) => setProgress(Math.round(p * 100)));
          if (text.trim().length < 10) {
            setError(`Couldn't extract enough text from PDF "${file.name}". The PDF might be scanned images — try uploading an image instead for OCR.`);
            continue;
          }
          newFiles.push({ name: file.name, type: file.type, size: file.size, text, file });
        } else if (file.type.startsWith('image/')) {
          setProgressLabel(`Scanning image: ${file.name}`);
          setProgress(0);
          const text = await recognizeText(file, (p) => setProgress(Math.round(p * 100)));
          if (text.trim().length < 10) {
            setError(`Couldn't read enough text from "${file.name}". Try a clearer, higher-contrast image with larger text.`);
            continue;
          }
          newFiles.push({ name: file.name, type: file.type, size: file.size, text, file });
        } else {
          setProgressLabel(`Reading: ${file.name}`);
          const text = await parseTextFile(file);
          if (text.trim().length < 10) {
            setError(`"${file.name}" doesn't contain enough readable text.`);
            continue;
          }
          newFiles.push({ name: file.name, type: file.type, size: file.size, text, file });
        }
      } catch (e) {
        setError(`Failed to process "${file.name}". ${e instanceof Error ? e.message : ''}`);
      }
    }

    if (newFiles.length > 0) {
      setUploadedFiles((prev) => [...prev, ...newFiles]);
      if (!title.trim() && newFiles.length > 0) {
        const baseName = newFiles[0].name.replace(/\.[^/.]+$/, '');
        setTitle(baseName);
      }
    }
    setParsingFile(false);
    setProgress(0);
    setProgressLabel('');
  }, [title]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const removeFile = (idx: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (type: string) => {
    if (type === 'application/pdf') return <FileIcon className="w-4 h-4 text-red-500 shrink-0" />;
    if (type.startsWith('image/')) return <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />;
    return <FileText className="w-4 h-4 text-sky-500 shrink-0" />;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center">
              <BookPlus className="w-5 h-5 text-sky-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800">Add Study Material</h2>
              <p className="text-xs text-slate-400">Upload a PDF, image, or text file — or paste text</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="label">Topic Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Photosynthesis, World War II, Newton's Laws"
              className="input-field"
              autoFocus
            />
          </div>

          <div>
            <label className="label">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Biology, History, Physics"
              className="input-field"
            />
          </div>

          <div>
            <label className="label">Upload Files (PDF, text, or images)</label>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all
                ${dragActive
                  ? 'border-sky-400 bg-sky-50'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,.csv,.rtf,.json,.html,.log,application/pdf,text/plain,text/markdown,text/csv,text/html,text/rtf,application/json,image/png,image/jpeg,image/jpg,image/webp"
                onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }}
                className="hidden"
              />
              {parsingFile ? (
                <div className="flex flex-col items-center gap-2">
                  <ScanLine className="w-7 h-7 text-sky-500 animate-pulse" />
                  <p className="text-sm text-slate-500">{progressLabel || 'Reading your file...'}</p>
                  {progress > 0 && (
                    <div className="w-48 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-500 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm">
                    <Upload className="w-5 h-5 text-slate-400" />
                  </div>
                  <p className="text-sm font-medium text-slate-600">
                    Drag & drop files here, or click to browse
                  </p>
                  <p className="text-xs text-slate-400">
                    PDF, text files (.txt, .md, .csv, .rtf) or images (.png, .jpg, .webp) — max 10MB
                  </p>
                </div>
              )}
            </div>
          </div>

          {uploadedFiles.length > 0 && (
            <div className="space-y-2">
              {uploadedFiles.map((f, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-sky-50 border border-sky-100 animate-fade-in">
                  {getFileIcon(f.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{f.name}</p>
                    <p className="text-xs text-slate-400">
                      {formatSize(f.size)} · {f.text.trim().split(/\s+/).filter(Boolean).length} words extracted
                    </p>
                  </div>
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <button
                    onClick={() => removeFile(i)}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-white hover:text-red-500 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="label">Or Type / Paste Study Material</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="You can also type or paste your study material here. The more detailed your content, the better the AI Teacher can help you learn, create notes, generate quizzes, and answer your questions."
              rows={6}
              className="input-field resize-y font-mono text-[13px] leading-relaxed"
            />
          </div>

          <p className="text-xs text-slate-400">
            Total: {allContent.trim().split(/\s+/).filter(Boolean).length} words
            {uploadedFiles.length > 0 && ` from ${uploadedFiles.length} file${uploadedFiles.length > 1 ? 's' : ''}`}
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSubmit} disabled={loading || parsingFile} className="btn-primary flex items-center gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookPlus className="w-4 h-4" />}
            {loading ? 'Saving...' : 'Add Material'}
          </button>
        </div>
      </div>
    </div>
  );
}
