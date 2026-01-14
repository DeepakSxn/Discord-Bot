-- Migration: Add channel_name and thread_name to thread_summaries
-- This allows the admin UI to display friendly names instead of IDs

ALTER TABLE thread_summaries 
ADD COLUMN IF NOT EXISTS channel_name TEXT,
ADD COLUMN IF NOT EXISTS thread_name TEXT,
ADD COLUMN IF NOT EXISTS guild_id TEXT;

-- Create index for faster lookups by guild
CREATE INDEX IF NOT EXISTS idx_thread_summaries_guild ON thread_summaries(guild_id);

-- Update existing rows to extract guild_id from scope_id if possible
-- Format: scope_id = "GUILD_ID:CHANNEL_OR_USER_ID"
UPDATE thread_summaries
SET guild_id = SPLIT_PART(scope_id, ':', 1)
WHERE guild_id IS NULL AND scope_id LIKE '%:%';
