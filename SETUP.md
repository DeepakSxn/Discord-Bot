# Setup Guide

## Phase 3: Supabase Integration

### Step 1: Create Supabase Project

1. Go to https://supabase.com and create a new project
2. Wait for the project to finish setting up
3. Go to Project Settings → API
4. Copy:
   - **Project URL** (e.g., `https://xxxxx.supabase.co`)
   - **Service Role Key** (⚠️ Keep this secret - backend only!)

### Step 2: Create Database Tables

1. Go to your Supabase project dashboard
2. Click on "SQL Editor" in the left sidebar
3. Click "New Query"
4. Copy and paste the **entire contents** of `database-schema.sql`
5. Click "Run" to execute the SQL

This creates the following tables:
- `guild_config` - Stores allowed channels per server
- `conversation_messages` - Stores raw conversation messages
- `thread_summaries` - Stores periodic conversation summaries
- `private_thread_ownership` - Tracks private thread ownership
- `documents` - Stores document metadata (for RAG) ⚠️ **Required for document uploads**
- `document_chunks` - Stores embedded text chunks (for RAG) ⚠️ **Required for document uploads**

**⚠️ Important:** If you get a "table 'documents' not found" error, you need to run the schema. You can either:
- Run the full `database-schema.sql` (recommended - creates all tables)
- Or run just `migrate-rag-tables.sql` if you only need the RAG tables

### Step 2.5: Enable Vector Extension (Required for RAG)

1. Go to your Supabase project dashboard
2. Click on "SQL Editor" in the left sidebar
3. Click "New Query"
4. Run this command:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
5. Click "Run" to execute

This enables the `pgvector` extension needed for vector similarity search.

### Step 2.6: Create Storage Bucket (Required for RAG)

1. Go to your Supabase project dashboard
2. Click on "Storage" in the left sidebar
3. Click "New bucket"
4. Name it: `knowledge`
5. Set it to **Private** (not public)
6. Click "Create bucket"

**Important:** The bucket name must be exactly `knowledge` (lowercase). This is where uploaded PDFs and documents are stored.

### Step 3: Configure Environment Variables

Add these to your `.env` file:

```env
# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key_here
```

### Step 4: Restart Your Bot

```bash
npm start
```

You should see:
```
✅ Supabase client initialized
✅ Bot is ready!
```

## Verification

1. **Test channel storage:**
   - Run `@YourBot use-channel` in a channel
   - Check Supabase dashboard → Table Editor → `guild_config`
   - You should see a row with your guild_id and channel_id

2. **Test memory persistence:**
   - Have a conversation with the bot
   - Restart the bot
   - Mention the bot again - it should remember the conversation!

## Troubleshooting

### "Supabase client not initialized"
- Check that `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are set in `.env`
- Make sure you're using the **Service Role Key**, not the anon key

### "relation does not exist"
- Run the SQL schema from `database-schema.sql` in your Supabase SQL Editor

### "permission denied"
- Make sure you're using the Service Role Key (bypasses RLS)
- Check that the tables exist in your Supabase project

### "Bucket not found" or "StorageApiError"
- **Create the storage bucket:** Go to Supabase Dashboard → Storage → New bucket
- Name it exactly: `knowledge`
- Set it to **Private**
- The bot needs this bucket to store uploaded PDFs and documents

### "PGRST205" error or "Could not find the table 'public.documents'"
- **The `documents` table doesn't exist** - You need to create it
- **Solution 1 (Recommended):** Run the full `database-schema.sql` in Supabase SQL Editor
- **Solution 2 (Quick fix):** Run `migrate-rag-tables.sql` to create just the RAG tables
- After running the SQL, verify tables exist:
  ```sql
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name IN ('documents', 'document_chunks');
  ```
- Ensure the `vector` extension is enabled: Run `CREATE EXTENSION IF NOT EXISTS vector;` in SQL Editor
- Ensure the `knowledge` storage bucket exists (see above)
