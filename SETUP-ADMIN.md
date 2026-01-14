# Admin Web Interface Setup Guide

## Overview

The admin web interface allows you to:
- Configure agent "brains" (system prompts) per Discord server
- Upload global PDF documents accessible to all agents
- Manage agent settings (RAG enable/disable)

## Step 1: Database Migration

Run the migration SQL in your Supabase SQL Editor:

```bash
# Run migrate-agent-configs.sql
```

This creates:
- `agent_configs` table for per-guild configurations
- Updates `documents` table to support `scope_type='global'`

## Step 2: Web App Setup

1. **Navigate to admin web directory:**
   ```bash
   cd admin-web
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

   Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
   - `SUPABASE_SERVICE_KEY` - Your Supabase service role key
   - `ADMIN_PASSWORD` - Password for admin access

4. **Run locally:**
   ```bash
   npm run dev
   ```

   Visit `http://localhost:3000`

5. **Deploy to Vercel:**
   ```bash
   npm install -g vercel
   vercel
   ```

   Add environment variables in Vercel dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY`
   - `ADMIN_PASSWORD`

## Step 3: Bot Integration

The bot automatically:
- ✅ Fetches agent config per guild from `agent_configs` table
- ✅ Uses the system prompt from DB (instead of hardcoded)
- ✅ Respects `rag_enabled` flag (skips RAG if disabled)
- ✅ Includes global documents in RAG retrieval

**No bot code changes needed** - just restart the bot after running the migration.

## Step 4: Using the Admin Interface

### Creating/Editing an Agent

1. Go to `/agent/new` or click "Edit" on an existing agent
2. Enter:
   - **Guild ID**: Discord server ID (right-click server → Server Settings → Widget → Server ID)
   - **Name**: Friendly name (optional)
   - **System Prompt**: The "brain" - defines agent behavior
   - **RAG Enabled**: Toggle knowledge retrieval on/off
3. Click "Save Agent"

### Uploading Global Documents

1. Go to `/knowledge`
2. Click "Choose File" and select a PDF
3. Click "Upload Document"
4. Document will be accessible to all agents (after processing)

**Note**: Currently, uploaded PDFs need to be processed (chunked + embedded). Options:
- **Option A**: Upload via Discord bot (it will process automatically)
- **Option B**: Implement processing endpoint (see `admin-web/app/api/knowledge/process/route.js`)
- **Option C**: Use Supabase Edge Function to process on upload

## Architecture

```
┌─────────────────┐
│  Admin Web App  │ (Vercel)
│   (Next.js)     │
└────────┬────────┘
         │
         │ Reads/Writes
         ▼
┌─────────────────┐
│    Supabase     │
│  - agent_configs│
│  - documents    │
│  - (global)     │
└────────┬────────┘
         │
         │ Reads
         ▼
┌─────────────────┐
│  Discord Bot    │
│  (Node.js)      │
└─────────────────┘
```

## Security Notes

- **Current**: Simple password auth (stored in localStorage)
- **Recommended for production**:
  - Discord OAuth integration
  - Supabase Auth with role-based access
  - Rate limiting on API routes
  - Environment variable protection

## Troubleshooting

### "No agents configured"
- Create an agent config for your guild ID
- Make sure you're using the correct Discord server ID

### "RAG not working"
- Check `rag_enabled` is `true` in agent config
- Verify documents are uploaded and processed
- Check bot logs for RAG retrieval errors

### "Upload fails"
- Verify Supabase Storage bucket `knowledge` exists
- Check service role key has storage permissions
- Ensure file is PDF format

## Next Steps

- [ ] Implement document processing endpoint
- [ ] Add Discord OAuth authentication
- [ ] Add agent prompt preview/test feature
- [ ] Add conversation history viewer
- [ ] Add analytics/metrics dashboard
