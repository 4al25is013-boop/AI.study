// SM-2 Spaced Repetition Algorithm
// Adjusts the ease factor and review interval based on performance quality.

export interface RepetitionResult {
  ease_factor: number;
  review_interval_days: number;
  next_review_at: string;
  mastery_level: number;
  status: 'learning' | 'practicing' | 'mastered';
}

// quality: 0-5 (0 = complete failure, 5 = perfect recall)
export function computeNextReview(
  easeFactor: number,
  intervalDays: number,
  timesReviewed: number,
  quality: number,
): RepetitionResult {
  // SM-2 ease factor adjustment
  let newEase = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (newEase < 1.3) newEase = 1.3;

  let newInterval: number;
  if (quality < 3) {
    // Failed — reset to short interval
    newInterval = 1;
  } else {
    if (timesReviewed === 0) {
      newInterval = 1;
    } else if (timesReviewed === 1) {
      newInterval = 3;
    } else {
      newInterval = Math.round(intervalDays * newEase);
    }
  }

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + newInterval);
  nextDate.setHours(9, 0, 0, 0); // 9 AM

  // Mastery level: 0-5, increases with successful reviews
  let mastery = 0;
  if (quality >= 3) {
    mastery = Math.min(5, Math.floor((timesReviewed + 1) / 2));
  }
  if (quality === 5) mastery = Math.min(5, mastery + 1);

  let status: RepetitionResult['status'] = 'learning';
  if (mastery >= 4) status = 'mastered';
  else if (mastery >= 2) status = 'practicing';

  return {
    ease_factor: Math.round(newEase * 100) / 100,
    review_interval_days: newInterval,
    next_review_at: nextDate.toISOString(),
    mastery_level: mastery,
    status,
  };
}

// Check which topics are due for review
export function isDueForReview(nextReviewAt: string): boolean {
  const due = new Date(nextReviewAt);
  return due.getTime() <= Date.now();
}

// Get days until next review (negative = overdue)
export function daysUntilReview(nextReviewAt: string): number {
  const due = new Date(nextReviewAt);
  const now = new Date();
  due.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}
