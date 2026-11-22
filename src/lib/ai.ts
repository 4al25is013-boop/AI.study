import type { QuizQuestionExplain } from './types';

const EDGE_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-teacher`;

const headers = {
  Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

async function callAI(body: Record<string, unknown>): Promise<Response> {
  const response = await fetch(EDGE_FUNCTION_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: `Request failed (${response.status})` }));
    throw new Error(err.error ?? `Request failed (${response.status})`);
  }
  return response;
}

export async function askTeacher(
  topicTitle: string,
  topicContent: string,
  messages: ChatTurn[],
): Promise<string> {
  const res = await callAI({ action: 'ask', topicTitle, topicContent, messages });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.answer as string;
}

export async function generateExplanationAI(
  topicTitle: string,
  topicContent: string,
): Promise<{ heading: string; body: string }[]> {
  const res = await callAI({ action: 'explain', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.sections || !Array.isArray(data.sections)) return [];
  return data.sections as { heading: string; body: string }[];
}

export async function generateNotesAI(
  topicTitle: string,
  topicContent: string,
): Promise<string[]> {
  const res = await callAI({ action: 'notes', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.notes || !Array.isArray(data.notes)) return [];
  return data.notes as string[];
}

export async function generateQuizAI(
  topicTitle: string,
  topicContent: string,
): Promise<QuizQuestionExplain[]> {
  const res = await callAI({ action: 'quiz', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.questions || !Array.isArray(data.questions)) return [];
  return data.questions as QuizQuestionExplain[];
}

export async function generateRecallPromptsAI(
  topicTitle: string,
  topicContent: string,
): Promise<string[]> {
  const res = await callAI({ action: 'recall', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.prompts || !Array.isArray(data.prompts)) return [];
  return data.prompts as string[];
}

export async function generateFlashcardsAI(
  topicTitle: string,
  topicContent: string,
): Promise<{ question: string; answer: string }[]> {
  const res = await callAI({ action: 'flashcards', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.flashcards || !Array.isArray(data.flashcards)) return [];
  return data.flashcards as { question: string; answer: string }[];
}

export async function generateSummaryAI(
  topicTitle: string,
  topicContent: string,
): Promise<{ summary: string; keyPoints: string[] }> {
  const res = await callAI({ action: 'summary', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return {
    summary: data.summary ?? '',
    keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
  };
}

export async function generateDefinitionsAI(
  topicTitle: string,
  topicContent: string,
): Promise<{ term: string; definition: string }[]> {
  const res = await callAI({ action: 'definitions', topicTitle, topicContent });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.definitions || !Array.isArray(data.definitions)) return [];
  return data.definitions as { term: string; definition: string }[];
}
