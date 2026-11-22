export interface Topic {
  id: string;
  title: string;
  content: string;
  subject: string;
  status: 'learning' | 'practicing' | 'mastered';
  mastery_level: number;
  ease_factor: number;
  review_interval_days: number;
  last_reviewed_at: string | null;
  next_review_at: string;
  times_reviewed: number;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  topic_id: string;
  content: string;
  created_at: string;
}

export interface QuizResult {
  id: string;
  topic_id: string;
  score: number;
  total: number;
  answers: QuizAnswer[];
  created_at: string;
}

export interface QuizAnswer {
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface RecallResult {
  id: string;
  topic_id: string;
  correct: number;
  total: number;
  created_at: string;
}

export interface StudySession {
  id: string;
  topic_id: string;
  planned_date: string;
  duration_minutes: number;
  session_type: 'learn' | 'revise' | 'quiz' | 'recall';
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface Reminder {
  id: string;
  topic_id: string;
  reminder_date: string;
  message: string;
  dismissed: boolean;
  created_at: string;
}

export interface ChatMessage {
  role: 'user' | 'teacher';
  content: string;
  timestamp: string;
}

export interface Document {
  id: string;
  topic_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  word_count: number;
  created_at: string;
}

export interface Flashcard {
  id: string;
  topic_id: string;
  question: string;
  answer: string;
  is_difficult: boolean;
  review_count: number;
  created_at: string;
}

export interface QuizQuestionExplain extends QuizQuestion {
  explanation: string;
}
