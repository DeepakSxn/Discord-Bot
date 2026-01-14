-- Additional SQL for RAG functionality
-- Run this AFTER the main database-schema.sql

-- Enable pgvector extension (required for vector similarity search)
CREATE EXTENSION IF NOT EXISTS vector;

-- Create RPC function for vector similarity search
-- This function finds the most similar document chunks
CREATE OR REPLACE FUNCTION match_document_chunks(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.7,
  match_count int DEFAULT 5,
  document_ids uuid[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  content text,
  document_id uuid,
  chunk_index integer,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    dc.id,
    dc.content,
    dc.document_id,
    dc.chunk_index,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM document_chunks dc
  WHERE 
    (document_ids IS NULL OR dc.document_id = ANY(document_ids))
    AND dc.embedding IS NOT NULL
    AND (1 - (dc.embedding <=> query_embedding)) >= match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Create Supabase Storage bucket for knowledge files
-- Note: This needs to be done in Supabase Dashboard > Storage
-- Or via Supabase CLI:
-- supabase storage create knowledge --public false

-- Grant necessary permissions (if using RLS)
-- ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

-- Example RLS policies (adjust as needed):
-- CREATE POLICY "Users can view documents in their scope"
--   ON documents FOR SELECT
--   USING (
--     (scope_type = 'shared' AND scope_id = current_setting('app.current_channel_id', true))
--     OR
--     (scope_type = 'private' AND scope_id = current_setting('app.current_user_id', true))
--   );
