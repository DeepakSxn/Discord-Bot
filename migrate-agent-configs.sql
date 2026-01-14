-- Migration script to add agent_configs table for per-guild system prompts
-- Run this in Supabase SQL Editor

-- Table: agent_configs
-- Stores per-guild agent configuration (system prompt, RAG settings)
CREATE TABLE IF NOT EXISTS agent_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id TEXT UNIQUE NOT NULL,
  name TEXT, -- Optional friendly name for the agent
  system_prompt TEXT NOT NULL,
  rag_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_agent_configs_guild ON agent_configs(guild_id);
CREATE INDEX IF NOT EXISTS idx_agent_configs_updated ON agent_configs(updated_at);

-- Update the updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_agent_configs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_agent_configs_updated_at
  BEFORE UPDATE ON agent_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_agent_configs_updated_at();

-- Update documents table to support 'global' scope_type
-- This allows web UI to upload global PDFs accessible by all agents
ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_scope_type_check;
ALTER TABLE documents ADD CONSTRAINT documents_scope_type_check 
  CHECK (scope_type IN ('shared', 'private', 'global'));

-- Verification query - run this to check if table exists
-- SELECT table_name FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_name = 'agent_configs';
