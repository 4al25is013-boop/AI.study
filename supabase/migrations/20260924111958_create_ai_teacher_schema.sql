/*
# AI Teacher — Database Schema

## Overview
Creates the full schema for an AI Teacher study app. Single-tenant (no auth) —
the app is used by one student who enters study material and the app acts as a
personal teacher: explains topics, generates notes, quizzes, active recall,
spaced repetition scheduling, progress tracking, and study planning.

## New Tables

1. **topics** — Study material entered by the student.
   - id (uuid PK)
   - title (text) — topic name
   - content (text) — the full study material
   - subject (text) — optional subject category
   - status (text) — 'learning' | 'practicing' | 'mastered' (default 'learning')
   - mastery_level (int) — 0-5, how well the student knows this topic
   - ease_factor (real) — SM-2 ease factor, starts at 2.5
   - review_interval_days (int) — days until next review, starts at 1
   - last_reviewed_at (timestamptz) — last time student reviewed
   - next_review_at (timestamptz) — scheduled next review date
   - times_reviewed (int) — count of reviews
   - created_at, updated_at (timestamptz)

2. **notes** — Generated revision notes per topic.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - content (text) — the generated notes
   - created_at (timestamptz)

3. **quiz_results** — Quiz attempt scores.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - score (int) — correct answers
   - total (int) — total questions
   - answers (jsonb) — detailed answer breakdown
   - created_at (timestamptz)

4. **recall_results** — Active recall session results.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - correct (int) — correct recalls
   - total (int) — total questions
   - created_at (timestamptz)

5. **study_sessions** — Planned study sessions from the planner.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - planned_date (date) — when the session is scheduled
   - duration_minutes (int) — planned duration
   - session_type (text) — 'learn' | 'revise' | 'quiz' | 'recall'
   - completed (boolean, default false)
   - completed_at (timestamptz)

6. **reminders** — Smart reminders for study/revision.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - reminder_date (date) — when to remind
   - message (text) — reminder text
   - dismissed (boolean, default false)
   - created_at (timestamptz)

## Security
- RLS enabled on all tables.
- Single-tenant (no auth): all policies use `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)` because the data is intentionally shared/public for this one-student app.
*/

-- topics
CREATE TABLE IF NOT EXISTS topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  subject text DEFAULT 'General',
  status text NOT NULL DEFAULT 'learning',
  mastery_level int NOT NULL DEFAULT 0,
  ease_factor real NOT NULL DEFAULT 2.5,
  review_interval_days int NOT NULL DEFAULT 1,
  last_reviewed_at timestamptz,
  next_review_at timestamptz DEFAULT (now() + interval '1 day'),
  times_reviewed int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_topics" ON topics;
CREATE POLICY "anon_select_topics" ON topics FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_topics" ON topics;
CREATE POLICY "anon_insert_topics" ON topics FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_topics" ON topics;
CREATE POLICY "anon_update_topics" ON topics FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_topics" ON topics;
CREATE POLICY "anon_delete_topics" ON topics FOR DELETE
  TO anon, authenticated USING (true);

-- notes
CREATE TABLE IF NOT EXISTS notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_notes" ON notes;
CREATE POLICY "anon_select_notes" ON notes FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_notes" ON notes;
CREATE POLICY "anon_insert_notes" ON notes FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_notes" ON notes;
CREATE POLICY "anon_update_notes" ON notes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_notes" ON notes;
CREATE POLICY "anon_delete_notes" ON notes FOR DELETE
  TO anon, authenticated USING (true);

-- quiz_results
CREATE TABLE IF NOT EXISTS quiz_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  score int NOT NULL,
  total int NOT NULL,
  answers jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE quiz_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_quiz_results" ON quiz_results;
CREATE POLICY "anon_select_quiz_results" ON quiz_results FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_quiz_results" ON quiz_results;
CREATE POLICY "anon_insert_quiz_results" ON quiz_results FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_quiz_results" ON quiz_results;
CREATE POLICY "anon_delete_quiz_results" ON quiz_results FOR DELETE
  TO anon, authenticated USING (true);

-- recall_results
CREATE TABLE IF NOT EXISTS recall_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  correct int NOT NULL,
  total int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE recall_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_recall_results" ON recall_results;
CREATE POLICY "anon_select_recall_results" ON recall_results FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_recall_results" ON recall_results;
CREATE POLICY "anon_insert_recall_results" ON recall_results FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_recall_results" ON recall_results;
CREATE POLICY "anon_delete_recall_results" ON recall_results FOR DELETE
  TO anon, authenticated USING (true);

-- study_sessions
CREATE TABLE IF NOT EXISTS study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  planned_date date NOT NULL,
  duration_minutes int NOT NULL DEFAULT 30,
  session_type text NOT NULL DEFAULT 'learn',
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_study_sessions" ON study_sessions;
CREATE POLICY "anon_select_study_sessions" ON study_sessions FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_study_sessions" ON study_sessions;
CREATE POLICY "anon_insert_study_sessions" ON study_sessions FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_study_sessions" ON study_sessions;
CREATE POLICY "anon_update_study_sessions" ON study_sessions FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_study_sessions" ON study_sessions;
CREATE POLICY "anon_delete_study_sessions" ON study_sessions FOR DELETE
  TO anon, authenticated USING (true);

-- reminders
CREATE TABLE IF NOT EXISTS reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  reminder_date date NOT NULL,
  message text NOT NULL,
  dismissed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_reminders" ON reminders;
CREATE POLICY "anon_select_reminders" ON reminders FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_reminders" ON reminders;
CREATE POLICY "anon_insert_reminders" ON reminders FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_reminders" ON reminders;
CREATE POLICY "anon_update_reminders" ON reminders FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_reminders" ON reminders;
CREATE POLICY "anon_delete_reminders" ON reminders FOR DELETE
  TO anon, authenticated USING (true);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_topics_next_review ON topics(next_review_at);
CREATE INDEX IF NOT EXISTS idx_topics_status ON topics(status);
CREATE INDEX IF NOT EXISTS idx_notes_topic ON notes(topic_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_topic ON quiz_results(topic_id);
CREATE INDEX IF NOT EXISTS idx_recall_results_topic ON recall_results(topic_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_date ON study_sessions(planned_date);
CREATE INDEX IF NOT EXISTS idx_study_sessions_topic ON study_sessions(topic_id);
CREATE INDEX IF NOT EXISTS idx_reminders_date ON reminders(reminder_date);
CREATE INDEX IF NOT EXISTS idx_reminders_topic ON reminders(topic_id);
