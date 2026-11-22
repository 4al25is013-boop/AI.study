// Text processing engine — extracts knowledge from study material to generate
// explanations, notes, quiz questions, recall prompts, and answer questions.
// This is a deterministic NLP-lite engine (no external API needed).

// ── Text utilities ─────────────────────────────────────────────

export function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .match(/[^.!?]+[.!?]+/g)
    ?.map((s) => s.trim())
    .filter((s) => s.length > 15) ?? [];
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was',
  'one', 'our', 'out', 'has', 'had', 'how', 'its', 'who', 'did', 'yes', 'may',
  'this', 'that', 'with', 'have', 'from', 'they', 'your', 'what', 'were',
  'been', 'will', 'each', 'said', 'than', 'then', 'into', 'them', 'some',
  'would', 'could', 'should', 'there', 'their', 'about', 'which', 'when',
  'these', 'other', 'after', 'also', 'such', 'very', 'only', 'just', 'like',
  'because', 'between', 'where', 'while', 'most', 'more', 'many', 'much',
]);

// ── Keyword extraction ──────────────────────────────────────────

export function extractKeywords(text: string, count = 10): string[] {
  const tokens = tokenize(text);
  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);

  // Boost multi-word terms by looking at bigrams
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = `${words[i]} ${words[i + 1]}`;
    if (words[i].length > 3 && words[i + 1].length > 3 &&
        !STOPWORDS.has(words[i]) && !STOPWORDS.has(words[i + 1])) {
      freq.set(bigram, (freq.get(bigram) ?? 0) + 2);
    }
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([w]) => w);
}

// ── Summary / Notes generation ──────────────────────────────────

function sentenceScore(sentence: string, keywords: Set<string>): number {
  const words = tokenize(sentence);
  if (words.length === 0) return 0;
  let score = 0;
  for (const w of words) if (keywords.has(w)) score += 1;
  // Position bonus — earlier sentences often introduce key concepts
  return score / Math.sqrt(words.length);
}

export function generateSummary(text: string, maxSentences = 6): string {
  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) return sentences.join(' ');

  const keywords = new Set(extractKeywords(text, 15));
  const scored = sentences.map((s, i) => ({
    sentence: s,
    score: sentenceScore(s, keywords) + (sentences.length - i) * 0.01,
  }));

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => sentences.indexOf(a.sentence) - sentences.indexOf(b.sentence))
    .map((s) => s.sentence)
    .join(' ');
}

export function generateNotes(text: string): string[] {
  const sentences = splitSentences(text);
  const keywords = new Set(extractKeywords(text, 15));
  const scored = sentences.map((s) => ({
    sentence: s,
    score: sentenceScore(s, keywords),
  }));

  // Pick top sentences as bullet points
  const top = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .sort((a, b) => sentences.indexOf(a.sentence) - sentences.indexOf(b.sentence));

  return top.map((s) => {
    let bullet = s.sentence
      .replace(/^(however|moreover|furthermore|additionally|therefore|thus|hence|consequently|in addition|for example|for instance)[,]?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    // Capitalize first letter
    bullet = bullet.charAt(0).toUpperCase() + bullet.slice(1);
    return bullet;
  });
}

// ── Explanation (simplified learning) ───────────────────────────

export function generateExplanation(text: string): { heading: string; body: string }[] {
  const sentences = splitSentences(text);
  const keywords = extractKeywords(text, 8);
  const sections: { heading: string; body: string }[] = [];

  // Group sentences around top keywords
  const usedSentences = new Set<number>();
  for (const kw of keywords.slice(0, 5)) {
    const kwWords = kw.split(' ');
    const matching: string[] = [];
    sentences.forEach((s, i) => {
      if (usedSentences.has(i)) return;
      const lower = s.toLowerCase();
      if (kwWords.every((w) => lower.includes(w))) {
        matching.push(s);
        usedSentences.add(i);
      }
    });
    if (matching.length > 0) {
      const heading = kw.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      sections.push({ heading, body: matching.join(' ') });
    }
  }

  // Add remaining sentences as "Overview"
  const remaining = sentences.filter((_, i) => !usedSentences.has(i));
  if (remaining.length > 0 && sections.length > 0) {
    sections.unshift({ heading: 'Overview', body: remaining.slice(0, 3).join(' ') });
  } else if (sections.length === 0 && remaining.length > 0) {
    sections.push({ heading: 'Summary', body: remaining.slice(0, 5).join(' ') });
  }

  return sections;
}

// ── Quiz question generation ────────────────────────────────────

import type { QuizQuestion } from './types';

export function generateQuiz(text: string, count = 5): QuizQuestion[] {
  const sentences = splitSentences(text);
  const keywords = extractKeywords(text, 20);
  const questions: QuizQuestion[] = [];
  const kwSet = new Set(keywords);

  // Find sentences with key terms to turn into fill-in-the-blank questions
  const candidates = sentences
    .map((s) => ({ sentence: s, score: sentenceScore(s, kwSet) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count * 3);

  for (const cand of candidates) {
    if (questions.length >= count) break;
    const words = cand.sentence.split(/\s+/);
    // Find the most "important" word in the sentence to blank out
    let blankIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < words.length; i++) {
      const clean = words[i].toLowerCase().replace(/[^a-z]/g, '');
      if (kwSet.has(clean) && words[i].length > 4) {
        const score = keywords.indexOf(clean);
        if (score > bestScore) {
          bestScore = score;
          blankIdx = i;
        }
      }
    }
    if (blankIdx === -1) continue;

    const answer = words[blankIdx].replace(/[^a-zA-Z]/g, '');
    if (answer.length < 3) continue;

    // Build the question with a blank
    const questionWords = [...words];
    questionWords[blankIdx] = '_____';
    const question = questionWords.join(' ');

    // Generate distractors from other keywords of similar length
    const distractors = keywords
      .filter((k) => {
        const clean = k.split(' ')[0];
        return clean !== answer.toLowerCase() &&
          Math.abs(clean.length - answer.length) <= 3 &&
          clean.length > 3 &&
          !cand.sentence.toLowerCase().includes(clean);
      })
      .slice(0, 3);

    if (distractors.length < 3) continue;

    const options = [answer, ...distractors.map((d) =>
      d.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    )];
    // Shuffle options
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    questions.push({
      question: `Fill in the blank: "${question}"`,
      options,
      correctIndex: options.indexOf(answer),
    });
  }

  return questions;
}

// ── Active recall prompts ──────────────────────────────────────

export function generateRecallPrompts(text: string, count = 5): string[] {
  const sentences = splitSentences(text);
  const keywords = new Set(extractKeywords(text, 15));
  const scored = sentences
    .map((s) => ({ sentence: s, score: sentenceScore(s, keywords) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count * 2);

  const prompts: string[] = [];
  for (const item of scored) {
    if (prompts.length >= count) break;
    // Convert statement to a recall prompt
    const s = item.sentence;
    // Try to find a key term and ask about it
    const kwMatch = [...keywords]
      .find((k) => s.toLowerCase().includes(k));

    if (kwMatch) {
      const term = kwMatch.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      prompts.push(`Explain: ${term} — What do you remember about it based on your study material?`);
    } else {
      // Strip the ending and ask the student to complete
      const trimmed = s.replace(/[.!?]+$/, '');
      prompts.push(`Recall and explain the following concept: "${trimmed}"`);
    }
  }

  return prompts;
}

// ── Ask AI Teacher (retrieval-based Q&A) ────────────────────────

export function answerQuestion(text: string, question: string): string {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return "I don't have enough study material to answer that question.";

  const qTokens = new Set(tokenize(question));
  if (qTokens.size === 0) return "Could you rephrase your question?";

  // Score each sentence by overlap with question tokens
  const scored = sentences.map((s) => {
    const sTokens = tokenize(s);
    let overlap = 0;
    for (const t of sTokens) if (qTokens.has(t)) overlap += 1;
    return { sentence: s, score: overlap / Math.sqrt(sTokens.length + 1) };
  });

  const top = scored.sort((a, b) => b.score - a.score);

  if (top[0].score === 0) {
    return "I couldn't find anything about that in your study material. Try asking about a topic that's covered in your notes.";
  }

  // Gather the best matching sentences
  const relevant = top.filter((s) => s.score > 0).slice(0, 3).map((s) => s.sentence);

  if (relevant.length === 1) {
    return `Based on your study material: ${relevant[0]}`;
  }

  return `Here's what your study material says:\n\n${relevant.map((s, i) => `${i + 1}. ${s}`).join('\n\n')}`;
}
