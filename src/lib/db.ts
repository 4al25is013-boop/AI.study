import { supabase } from './supabase';
import type { Topic, Note, QuizResult, QuizAnswer, RecallResult, StudySession, Reminder, Document, Flashcard } from './types';
import { computeNextReview } from './spacedRepetition';

// ── Topics ──────────────────────────────────────────────────────

export async function fetchTopics(): Promise<Topic[]> {
  const { data, error } = await supabase
    .from('topics')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Topic[];
}

export async function createTopic(title: string, content: string, subject: string): Promise<Topic> {
  const { data, error } = await supabase
    .from('topics')
    .insert({ title, content, subject })
    .select()
    .single();
  if (error) throw error;
  return data as Topic;
}

export async function deleteTopic(id: string): Promise<void> {
  const { error } = await supabase.from('topics').delete().eq('id', id);
  if (error) throw error;
}

export async function updateTopicReview(
  id: string,
  quality: number,
  current: { ease_factor: number; review_interval_days: number; times_reviewed: number },
): Promise<void> {
  const result = computeNextReview(
    current.ease_factor,
    current.review_interval_days,
    current.times_reviewed,
    quality,
  );
  const { error } = await supabase
    .from('topics')
    .update({
      ease_factor: result.ease_factor,
      review_interval_days: result.review_interval_days,
      next_review_at: result.next_review_at,
      last_reviewed_at: new Date().toISOString(),
      times_reviewed: current.times_reviewed + 1,
      mastery_level: result.mastery_level,
      status: result.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw error;
}

// ── Notes ───────────────────────────────────────────────────────

export async function fetchNotes(topicId: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('topic_id', topicId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Note[];
}

export async function saveNote(topicId: string, content: string): Promise<Note> {
  const { data, error } = await supabase
    .from('notes')
    .insert({ topic_id: topicId, content })
    .select()
    .single();
  if (error) throw error;
  return data as Note;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase.from('notes').delete().eq('id', id);
  if (error) throw error;
}

// ── Quiz Results ────────────────────────────────────────────────

export async function fetchQuizResults(topicId: string): Promise<QuizResult[]> {
  const { data, error } = await supabase
    .from('quiz_results')
    .select('*')
    .eq('topic_id', topicId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as QuizResult[];
}

export async function saveQuizResult(
  topicId: string,
  score: number,
  total: number,
  answers: QuizAnswer[],
): Promise<void> {
  const { error } = await supabase
    .from('quiz_results')
    .insert({ topic_id: topicId, score, total, answers });
  if (error) throw error;
}

// ── Recall Results ──────────────────────────────────────────────

export async function fetchRecallResults(topicId: string): Promise<RecallResult[]> {
  const { data, error } = await supabase
    .from('recall_results')
    .select('*')
    .eq('topic_id', topicId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as RecallResult[];
}

export async function saveRecallResult(topicId: string, correct: number, total: number): Promise<void> {
  const { error } = await supabase
    .from('recall_results')
    .insert({ topic_id: topicId, correct, total });
  if (error) throw error;
}

// ── Study Sessions ──────────────────────────────────────────────

export async function fetchStudySessions(): Promise<StudySession[]> {
  const { data, error } = await supabase
    .from('study_sessions')
    .select('*')
    .order('planned_date', { ascending: true });
  if (error) throw error;
  return data as StudySession[];
}

export async function createStudySession(
  topicId: string,
  plannedDate: string,
  durationMinutes: number,
  sessionType: StudySession['session_type'],
): Promise<void> {
  const { error } = await supabase
    .from('study_sessions')
    .insert({
      topic_id: topicId,
      planned_date: plannedDate,
      duration_minutes: durationMinutes,
      session_type: sessionType,
    });
  if (error) throw error;
}

export async function completeStudySession(id: string): Promise<void> {
  const { error } = await supabase
    .from('study_sessions')
    .update({ completed: true, completed_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteStudySession(id: string): Promise<void> {
  const { error } = await supabase.from('study_sessions').delete().eq('id', id);
  if (error) throw error;
}

// ── Reminders ───────────────────────────────────────────────────

export async function fetchReminders(): Promise<Reminder[]> {
  const { data, error } = await supabase
    .from('reminders')
    .select('*')
    .order('reminder_date', { ascending: true });
  if (error) throw error;
  return data as Reminder[];
}

export async function createReminder(topicId: string, reminderDate: string, message: string): Promise<void> {
  const { error } = await supabase
    .from('reminders')
    .insert({ topic_id: topicId, reminder_date: reminderDate, message });
  if (error) throw error;
}

export async function dismissReminder(id: string): Promise<void> {
  const { error } = await supabase
    .from('reminders')
    .update({ dismissed: true })
    .eq('id', id);
  if (error) throw error;
}

// ── Stats ───────────────────────────────────────────────────────

export async function fetchStats(): Promise<{
  totalTopics: number;
  mastered: number;
  dueForReview: number;
  quizzesTaken: number;
  avgQuizScore: number;
  recallSessions: number;
}> {
  const [topicsRes, quizRes, recallRes] = await Promise.all([
    supabase.from('topics').select('*'),
    supabase.from('quiz_results').select('score, total'),
    supabase.from('recall_results').select('id'),
  ]);

  const topics = (topicsRes.data ?? []) as Topic[];
  const quizzes = (quizRes.data ?? []) as { score: number; total: number }[];

  const now = new Date().toISOString();
  const dueForReview = topics.filter((t) => t.next_review_at <= now).length;
  const mastered = topics.filter((t) => t.status === 'mastered').length;

  const avgScore = quizzes.length > 0
    ? Math.round((quizzes.reduce((sum, q) => sum + (q.score / q.total), 0) / quizzes.length) * 100)
    : 0;

  return {
    totalTopics: topics.length,
    mastered,
    dueForReview,
    quizzesTaken: quizzes.length,
    avgQuizScore: avgScore,
    recallSessions: recallRes.data?.length ?? 0,
  };
}

// ── Documents ───────────────────────────────────────────────────

export async function fetchDocuments(topicId?: string): Promise<Document[]> {
  let query = supabase.from('documents').select('*');
  if (topicId) query = query.eq('topic_id', topicId);
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data as Document[];
}

export async function createDocument(
  topicId: string,
  fileName: string,
  fileType: string,
  fileSize: number,
  storagePath: string,
  wordCount: number,
): Promise<Document> {
  const { data, error } = await supabase
    .from('documents')
    .insert({
      topic_id: topicId,
      file_name: fileName,
      file_type: fileType,
      file_size: fileSize,
      storage_path: storagePath,
      word_count: wordCount,
    })
    .select()
    .single();
  if (error) throw error;
  return data as Document;
}

export async function deleteDocument(id: string, storagePath: string): Promise<void> {
  const { error: storageError } = await supabase.storage
    .from('study-documents')
    .remove([storagePath]);
  if (storageError) console.error('Storage deletion error:', storageError);
  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) throw error;
}

export async function uploadFileToStorage(
  file: File,
  path: string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const { error } = await supabase.storage
    .from('study-documents')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
  if (error) throw error;
  if (onProgress) onProgress(1);
  return path;
}

export function getDocumentUrl(storagePath: string): string {
  const { data } = supabase.storage
    .from('study-documents')
    .getPublicUrl(storagePath);
  return data.publicUrl;
}

// ── Flashcards ──────────────────────────────────────────────────

export async function fetchFlashcards(topicId: string): Promise<Flashcard[]> {
  const { data, error } = await supabase
    .from('flashcards')
    .select('*')
    .eq('topic_id', topicId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Flashcard[];
}

export async function saveFlashcards(
  topicId: string,
  cards: { question: string; answer: string }[],
): Promise<Flashcard[]> {
  const rows = cards.map((c) => ({ topic_id: topicId, question: c.question, answer: c.answer }));
  const { data, error } = await supabase
    .from('flashcards')
    .insert(rows)
    .select();
  if (error) throw error;
  return data as Flashcard[];
}

export async function toggleFlashcardDifficult(id: string, isDifficult: boolean): Promise<void> {
  const { error } = await supabase
    .from('flashcards')
    .update({ is_difficult: isDifficult })
    .eq('id', id);
  if (error) throw error;
}

export async function incrementFlashcardReview(id: string): Promise<void> {
  const { error } = await supabase.rpc('increment_flashcard_review', { card_id: id });
  if (error) {
    // Fallback: read + update
    const { data } = await supabase.from('flashcards').select('review_count').eq('id', id).single();
    if (data) {
      await supabase.from('flashcards').update({ review_count: (data.review_count ?? 0) + 1 }).eq('id', id);
    }
  }
}

export async function deleteFlashcard(id: string): Promise<void> {
  const { error } = await supabase.from('flashcards').delete().eq('id', id);
  if (error) throw error;
}

export async function deleteAllFlashcards(topicId: string): Promise<void> {
  const { error } = await supabase.from('flashcards').delete().eq('topic_id', topicId);
  if (error) throw error;
}
