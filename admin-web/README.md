# Discord Bot Admin Web Interface

Admin console for managing Discord AI Bot agent configurations and global knowledge base.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
   - `SUPABASE_SERVICE_KEY` - Your Supabase service role key (⚠️ backend only)
   - `OPENAI_API_KEY` - **Required for RAG** - OpenAI API key for generating document embeddings
   - `ADMIN_EMAIL` - Email address for admin login
   - `ADMIN_PASSWORD` - Password for admin access
   
   See `ENV_VARIABLES.md` for detailed explanation of why OpenAI API key is needed.

3. **Run database migration:**
   Run `migrate-agent-configs.sql` in your Supabase SQL Editor to create the `agent_configs` table.
   
   Run `migrate-add-channel-names.sql` in your Supabase SQL Editor to add channel/thread name columns to `thread_summaries` (for better UI display).

4. **Start development server:**
   ```bash
   npm run dev
   ```

5. **Deploy to Vercel:**
   ```bash
   vercel
   ```
   Make sure to add environment variables in Vercel dashboard.

## Features

- **Agent Management**: Create and edit per-guild agent configurations
  - System prompt (the "brain")
  - RAG enable/disable toggle
  - Friendly name

- **Global Knowledge Base**: Upload PDF documents accessible to all agents

## Security Notes

- Currently uses simple password-based auth (stored in localStorage)
- For production, consider:
  - Discord OAuth integration
  - Supabase Auth
  - Proper session management
  - Rate limiting

## TODO

- [ ] Document processing endpoint (chunking + embedding) for uploaded PDFs
- [ ] Better authentication (Discord OAuth)
- [ ] Preview/test agent prompts
- [ ] View conversation history per agent
- [ ] Analytics/metrics dashboard
