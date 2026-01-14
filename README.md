# Discord AI Bot

A Discord bot powered by AI with memory and rules engine.

## Features

- 🤖 AI-powered responses using OpenAI-compatible APIs
- 🧵 Thread-based memory system (Discord threads + channels)
- 💾 Raw message storage (append-only truth)
- 📊 Batch summarization (every 50 messages)
- 🔒 Rules engine with channel allow-list (persisted in Supabase)
- 📝 Configurable system instructions
- 💾 Persistent storage with Supabase (survives bot restarts)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up Supabase database:**
   - Create a Supabase project at https://supabase.com
   - Run the SQL schema from `database-schema.sql` in your Supabase SQL Editor
   - Copy your Project URL and Service Role Key

3. **Configure environment variables:**
   - Copy `.env.example` to `.env`
   - Fill in your `DISCORD_TOKEN`, `OPENAI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_KEY`

4. **Run the bot:**
   ```bash
   npm start
   ```

## Configuration

Edit `.env` file to configure:

- `DISCORD_TOKEN` - Your Discord bot token (required)
- `OPENAI_API_KEY` - Your OpenAI API key (required)
- `SUPABASE_URL` - Your Supabase project URL (required)
- `SUPABASE_SERVICE_KEY` - Your Supabase service role key (required, backend only)
- `AI_API_URL` - API endpoint (defaults to OpenAI)
- `AI_MODEL` - Model to use (defaults to gpt-3.5-turbo)
- `SYSTEM_INSTRUCTIONS` - Custom system prompt (optional)

## Usage

1. Invite the bot to your Discord server
2. Set allowed channels: `@YourBot use-channel` (admin/owner only)
3. Mention the bot in an allowed channel
4. The bot will respond with AI-generated messages
5. The bot maintains conversation context per channel (persisted in Supabase)

### Commands

- `@YourBot use-channel` - Add current channel as allowed (admin/owner only)
- `@YourBot remove-channel` - Remove current channel from allowed (admin/owner only)
- `@YourBot list-channels` - List all allowed channels
- `@YourBot private` - Create a private chat thread (isolated memory per user)
- `@YourBot debug` - Show debug information (admin/owner only)

### Private Threads

Users can create private chat threads where:
- Memory is isolated per user
- No other user can affect the context
- Only the thread creator can interact with the bot
- Perfect for personal AI assistance

To use: `@YourBot private` in an allowed channel. The bot will create a private thread for you.

## Project Structure

```
src/
 ├── index.js          # Entry point
 ├── discord.js        # Discord client and message handling
 ├── ai.js             # AI API integration
 ├── messageStore.js   # Raw message storage (Supabase-backed)
 ├── threadSummary.js  # Thread summary management
 ├── summarizer.js     # Batch summarization logic
 ├── rules.js          # Rules engine
 ├── channelStore.js   # Channel store (Supabase-backed)
 ├── supabase.js       # Supabase client configuration
 ├── permissions.js    # Permission helpers
 ├── config.js         # Configuration
 └── memory.js         # ⚠️ DEPRECATED - See messageStore.js
```

## Database Schema

The bot uses three Supabase tables:

1. **guild_config** - Stores allowed channels per server
2. **conversation_messages** - Stores raw conversation messages (append-only)
3. **thread_summaries** - Stores periodic summaries for threads

See `database-schema.sql` for the complete schema.

## Memory Architecture

The bot uses a **3-layer memory model** with **scope isolation**:

### Memory Layers

1. **Raw Messages** - All user and AI messages stored in `conversation_messages` (truth, append-only)
2. **Thread Summary** - Compressed memory stored in `thread_summaries` (updated every 50 messages)
3. **Recent Messages** - Last 5-10 messages for short-term precision

### Memory Scopes

The bot supports two memory scopes for complete isolation:

- **Shared Scope** (`shared`) - Channel-based memory, shared by all users in the channel
- **Private Scope** (`private`) - User-based memory, isolated per user in private threads

When generating responses, the AI receives:
- System Instructions
- Thread Summary (long-term memory, scoped)
- Recent Messages (short-term precision, scoped)
- Current User Message

This provides both long-term context, recent accuracy, and complete privacy isolation.

## Future Enhancements

- Admin Dashboard for managing channels
- More sophisticated memory management
- Implement rate limiting
- Add more commands
