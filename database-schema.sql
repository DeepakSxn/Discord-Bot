-- Supabase Database Schema for Discord AI Bot (Phase 3 - Thread-Based Memory)
-- Run these SQL commands in your Supabase SQL Editor

-- Table 1: guild_config
-- Stores allowed channels per server (guild)
-- Multiple channels are stored as JSON array in allowed_channel_id
CREATE TABLE IF NOT EXISTS guild_config (
  guild_id TEXT PRIMARY KEY,
  allowed_channel_id TEXT, -- JSON array of channel IDs: ["channel1", "channel2"]
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table 2: conversation_messages
-- Stores raw conversation messages (append-only truth)
-- No summarization - just stores everything
-- Supports both shared (channel) and private (user) scopes
CREATE TABLE IF NOT EXISTS conversation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id TEXT NOT NULL,
  scope_type TEXT CHECK (scope_type IN ('shared', 'private')) NOT NULL,
  scope_id TEXT NOT NULL,
  role TEXT CHECK (role IN ('user', 'assistant')) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table 3: thread_summaries
-- Stores periodic summaries for threads
-- Supports both shared (channel) and private (user) scopes
CREATE TABLE IF NOT EXISTS thread_summaries (
  thread_id TEXT NOT NULL,
  scope_type TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  summary TEXT,
  last_summarized_at TIMESTAMPTZ,
  message_count INTEGER DEFAULT 0,
  PRIMARY KEY (scope_type, scope_id)
);

-- Table 4: private_thread_ownership
-- Tracks which user owns which private thread
CREATE TABLE IF NOT EXISTS private_thread_ownership (
  thread_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  guild_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_guild_config_updated_at ON guild_config(updated_at);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_thread_created ON conversation_messages(thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_scope ON conversation_messages(scope_type, scope_id, created_at);
CREATE INDEX IF NOT EXISTS idx_thread_summaries_last_summarized ON thread_summaries(last_summarized_at);
CREATE INDEX IF NOT EXISTS idx_private_thread_ownership_user ON private_thread_ownership(user_id);
CREATE INDEX IF NOT EXISTS idx_private_thread_ownership_guild ON private_thread_ownership(guild_id);

-- Optional: Enable Row Level Security (RLS) if needed
-- ALTER TABLE guild_config ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE conversation_messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE thread_summaries ENABLE ROW LEVEL SECURITY;

-- Note: Since we're using Service Role Key, RLS is bypassed
-- If you want to add RLS policies later, you can create policies here

-- Table 4: documents
-- Stores uploaded files metadata
-- Supports both shared (channel) and private (user) scopes
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type TEXT CHECK (scope_type IN ('shared', 'private')) NOT NULL,
  scope_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  storage_path TEXT, -- Path in Supabase Storage
  file_hash TEXT, -- For duplicate detection
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table 5: document_chunks
-- Stores embedded text chunks from documents
CREATE TABLE IF NOT EXISTS document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  embedding vector(1536), -- OpenAI embeddings are 1536 dimensions
  chunk_index INTEGER, -- Order of chunk in document
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_documents_scope ON documents(scope_type, scope_id);
CREATE INDEX IF NOT EXISTS idx_documents_created ON documents(created_at);
CREATE INDEX IF NOT EXISTS idx_document_chunks_document ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding ON document_chunks USING ivfflat (embedding vector_cosine_ops);

-- Note: The ivfflat index requires the pgvector extension
-- Run this in Supabase SQL Editor if not already enabled:
-- CREATE EXTENSION IF NOT EXISTS vector;

-- Migration notes:
-- If you have the old conversation_state table, you can drop it:
-- DROP TABLE IF EXISTS conversation_state;

-- If you have existing conversation_messages or thread_summaries tables without scope columns:
-- ALTER TABLE conversation_messages ADD COLUMN IF NOT EXISTS scope_type TEXT CHECK (scope_type IN ('shared', 'private')) NOT NULL DEFAULT 'shared';
-- ALTER TABLE conversation_messages ADD COLUMN IF NOT EXISTS scope_id TEXT NOT NULL DEFAULT '';
-- ALTER TABLE thread_summaries ADD COLUMN IF NOT EXISTS scope_type TEXT NOT NULL DEFAULT 'shared';
-- ALTER TABLE thread_summaries ADD COLUMN IF NOT EXISTS scope_id TEXT NOT NULL DEFAULT '';
-- Then update existing rows to set proper scope_id values before removing DEFAULT constraints
