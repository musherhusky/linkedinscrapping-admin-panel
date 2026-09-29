-- Migration: create assistant tables (insights, assistant_conversations, assistant_messages)
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Backs the AI Assistant (Fase 1): a lazy once-a-day insights cache and
-- persisted chat history. Same RLS pattern as categories.sql: users see only
-- their own rows. Writes only ever happen from Vercel Functions using the
-- service-role key (bypasses RLS), so there are no insert/update/delete
-- policies for the authenticated role — SELECT only.

CREATE TABLE IF NOT EXISTS insights (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date       date NOT NULL,
  blocks     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

ALTER TABLE insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_insights" ON insights
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS assistant_conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE assistant_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_conversations" ON assistant_conversations
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS assistant_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  content         jsonb NOT NULL,
  model           text,
  tools_used      jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_conversation
  ON assistant_messages (conversation_id, created_at);

ALTER TABLE assistant_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_messages" ON assistant_messages
  FOR SELECT USING (auth.uid() = user_id);
