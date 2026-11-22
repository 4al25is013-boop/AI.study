/*
# AI Teacher Platform Upgrade — Documents, Flashcards, Storage

## Overview
Upgrades the existing AI Teacher schema to support:
1. Document/file management — uploaded PDFs and other files stored in Supabase Storage with metadata tracked in a `documents` table.
2. Smart flashcards — AI-generated Q&A flashcards per topic with a "difficult" flag for revision mode.

## New Tables

1. **documents** — Metadata for uploaded study files.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE) — which topic this file belongs to
   - file_name (text) — original file name
   - file_type (text) — MIME type
   - file_size (bigint) — size in bytes
   - storage_path (text) — path in the storage bucket
   - word_count (int) — extracted word count
   - created_at (timestamptz)

2. **flashcards** — AI-generated flashcards per topic.
   - id (uuid PK)
   - topic_id (uuid FK → topics.id ON DELETE CASCADE)
   - question (text) — front of card
   - answer (text) — back of card
   - is_difficult (boolean, default false) — student marked as difficult
   - review_count (int, default 0) — how many times reviewed
   - created_at (timestamptz)

## Storage
- Creates a storage bucket `study-documents` for file uploads.
- Sets public-read policies so the frontend can upload and retrieve files.

## Security
- RLS enabled on both new tables.
- Single-tenant (no auth): policies use `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`.
- Grants CRUD to `anon, authenticated` on both tables.
*/

-- documents table
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  storage_path text NOT NULL,
  word_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON documents TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_documents" ON documents;
CREATE POLICY "anon_select_documents" ON documents FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_documents" ON documents;
CREATE POLICY "anon_insert_documents" ON documents FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_documents" ON documents;
CREATE POLICY "anon_update_documents" ON documents FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_documents" ON documents;
CREATE POLICY "anon_delete_documents" ON documents FOR DELETE
  TO anon, authenticated USING (true);

-- flashcards table
CREATE TABLE IF NOT EXISTS flashcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer text NOT NULL,
  is_difficult boolean NOT NULL DEFAULT false,
  review_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON flashcards TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_flashcards" ON flashcards;
CREATE POLICY "anon_select_flashcards" ON flashcards FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_flashcards" ON flashcards;
CREATE POLICY "anon_insert_flashcards" ON flashcards FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_flashcards" ON flashcards;
CREATE POLICY "anon_update_flashcards" ON flashcards FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_flashcards" ON flashcards;
CREATE POLICY "anon_delete_flashcards" ON flashcards FOR DELETE
  TO anon, authenticated USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_documents_topic ON documents(topic_id);
CREATE INDEX IF NOT EXISTS idx_flashcards_topic ON flashcards(topic_id);
CREATE INDEX IF NOT EXISTS idx_flashcards_difficult ON flashcards(is_difficult);

-- Storage bucket for uploaded documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('study-documents', 'study-documents', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: allow anon + authenticated to manage files
DROP POLICY IF EXISTS "anon_upload_documents" ON storage.objects;
CREATE POLICY "anon_upload_documents" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'study-documents');

DROP POLICY IF EXISTS "anon_read_documents" ON storage.objects;
CREATE POLICY "anon_read_documents" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'study-documents');

DROP POLICY IF EXISTS "anon_delete_documents" ON storage.objects;
CREATE POLICY "anon_delete_documents" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'study-documents');
