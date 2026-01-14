# 🤖 Discord Bot - Complete Commands & Features Guide

## 📋 Table of Contents
1. [Commands](#commands)
2. [Core Features](#core-features)
3. [Memory System](#memory-system)
4. [Knowledge Base (RAG)](#knowledge-base-rag)
5. [Admin Web Interface](#admin-web-interface)

---

## 🎯 Commands

All commands require mentioning the bot (e.g., `@YourBot command`).

### 1. **`@YourBot use-channel`** (Admin/Owner Only)
- **Purpose**: Add the current channel to the allowed channels list
- **Permissions**: Server owners and administrators only
- **Usage**: `@YourBot use-channel` or `@YourBot usechannel` or `@YourBot use_channel`
- **Response**: Confirms channel addition and shows total allowed channels
- **Note**: Works only in server channels (not DMs)

### 2. **`@YourBot remove-channel`** (Admin/Owner Only)
- **Purpose**: Remove the current channel from allowed channels
- **Permissions**: Server owners and administrators only
- **Usage**: `@YourBot remove-channel` or `@YourBot removechannel` or `@YourBot unuse-channel`
- **Response**: Confirms channel removal and shows remaining allowed channels
- **Note**: Works only in server channels (not DMs)

### 3. **`@YourBot list-channels`**
- **Purpose**: List all allowed channels for the current server
- **Permissions**: Anyone (public command)
- **Usage**: `@YourBot list-channels` or `@YourBot listchannels` or `@YourBot channels`
- **Response**: Shows all allowed channels with their names
- **Note**: Works only in server channels (not DMs)

### 4. **`@YourBot private`**
- **Purpose**: Create a private chat thread for isolated conversations
- **Permissions**: Anyone (in allowed channels)
- **Usage**: `@YourBot private`
- **Response**: Creates a private thread named `🤖 private-chat-{username}`
- **Features**:
  - Memory is isolated per user
  - Only the thread creator can interact with the bot
  - Other users cannot affect the context
  - Perfect for personal AI assistance
- **Note**: Must be used in a regular channel (not already in a thread)

### 5. **`@YourBot debug`** (Admin/Owner Only)
- **Purpose**: Show debug information for troubleshooting
- **Permissions**: Server owners and administrators only
- **Usage**: `@YourBot debug`
- **Response**: Shows:
  - Guild ID
  - Current Channel ID
  - Whether channel is allowed
  - Allowed channels count and IDs
  - Supabase connection status
  - All stored data
- **Note**: Works only in server channels (not DMs)

### 6. **Regular AI Chat** (No Command)
- **Purpose**: Get AI-powered responses to your questions
- **Usage**: Simply mention the bot with your question: `@YourBot your question here`
- **Requirements**: 
  - Channel must be in the allowed channels list
  - Bot must be mentioned in the message
- **Features**:
  - Uses RAG (Retrieval-Augmented Generation) if enabled
  - Maintains conversation context
  - Remembers previous messages in the thread/channel
  - Uses knowledge base documents when relevant

---

## ⚡ Core Features

### 🤖 AI-Powered Responses
- **Model**: Configurable (default: GPT-3.5-turbo or GPT-4)
- **API**: OpenAI-compatible APIs supported
- **Context-Aware**: Uses layered memory system for intelligent responses
- **Customizable**: System instructions configurable via admin web interface

### 🧵 Thread-Based Memory System
- **Shared Scope**: Channel-based memory shared by all users
- **Private Scope**: User-based memory isolated per user in private threads
- **Thread Support**: Works in both regular channels and Discord threads
- **Scope Isolation**: Complete memory separation between different contexts

### 💾 Persistent Storage
- **Database**: Supabase (PostgreSQL)
- **Survives Restarts**: All data persists across bot restarts
- **Append-Only**: Raw messages stored as immutable truth
- **Scalable**: Handles multiple servers and channels

### 📊 Auto-Summarization
- **Threshold**: Every 10 message exchanges (20 messages total)
- **Purpose**: Compress long conversations for efficient context
- **Storage**: Summaries stored in `thread_summaries` table
- **Automatic**: No manual intervention required

### 🔒 Channel Allow-List System
- **Security**: Bot only responds in allowed channels
- **Per-Server**: Each server has its own allowed channels list
- **Persistent**: Stored in Supabase `guild_config` table
- **Admin Control**: Only admins/owners can manage channels

---

## 🧠 Memory System

### 3-Layer Memory Architecture

#### 1. **Raw Messages** (Truth Layer)
- **Storage**: `conversation_messages` table
- **Purpose**: Append-only truth of all conversations
- **Scope**: Isolated by `scope_type` and `scope_id`
- **Retention**: Permanent (never deleted automatically)

#### 2. **Thread Summary** (Long-Term Memory)
- **Storage**: `thread_summaries` table
- **Purpose**: Compressed context of conversation history
- **Update Frequency**: Every 10 exchanges (20 messages)
- **Scope**: Isolated per thread/channel
- **Content**: AI-generated summary of conversation

#### 3. **Recent Messages** (Short-Term Memory)
- **Storage**: Retrieved from `conversation_messages`
- **Purpose**: Last 10 messages for precise context
- **Scope**: Isolated per thread/channel
- **Order**: Chronological (oldest to newest)

### Memory Scopes

#### **Shared Scope** (`shared`)
- **Scope ID Format**: `{guildId}:{channelId}`
- **Use Case**: Regular channels and public threads
- **Isolation**: Per channel/thread
- **Access**: All users in the channel can see and affect memory

#### **Private Scope** (`private`)
- **Scope ID Format**: `{guildId}:{userId}`
- **Use Case**: Private threads created with `@YourBot private`
- **Isolation**: Per user
- **Access**: Only the thread creator can interact

### Context Assembly
When generating a response, the AI receives:
1. **System Instructions** (from admin config)
2. **Thread Summary** (long-term memory, scoped)
3. **Knowledge Chunks** (RAG, if enabled)
4. **Recent Messages** (last 10 messages, scoped)
5. **Current User Message**

---

## 📚 Knowledge Base (RAG)

### Document Upload
- **Supported Formats**: PDF files
- **Upload Method**: Attach PDF file to a message in an allowed channel
- **Processing**: Automatic chunking and embedding generation
- **Storage**: 
  - Files stored in Supabase Storage (`knowledge` bucket)
  - Metadata in `documents` table
  - Chunks with embeddings in `document_chunks` table

### Document Scopes
- **Channel-Specific**: Documents uploaded in a channel are scoped to that channel
- **Private Thread**: Documents uploaded in private threads are scoped to that user
- **Global**: Documents uploaded via admin web interface are globally accessible

### RAG Retrieval
- **Similarity Search**: Vector similarity search using embeddings
- **Threshold**: 0.3 similarity score (configurable)
- **Chunk Limit**: Top 5 most relevant chunks retrieved
- **Fallback**: If RPC fails, falls back to alternative search methods
- **Integration**: Automatically included in AI context when relevant

### RAG Configuration
- **Enable/Disable**: Controlled via admin web interface
- **Per-Agent**: RAG can be enabled/disabled per agent configuration
- **Global Documents**: Always included regardless of scope

---

## 🌐 Admin Web Interface

### Access
- **URL**: Hosted on Vercel (or your deployment)
- **Authentication**: Email and password (stored in environment variables)
- **Environment Variables**: `ADMIN_EMAIL` and `ADMIN_PASSWORD`

### Features

#### 1. **Agent Configuration**
- **System Prompt Editor**: Configure the bot's "brain" (system instructions)
- **RAG Toggle**: Enable/disable RAG for the agent
- **Global Agent**: Single global agent configuration (not per-guild)
- **Real-Time Updates**: Changes apply immediately to bot responses

#### 2. **Knowledge Base Management**
- **Global PDF Upload**: Upload PDFs accessible to all agents
- **Document List**: View all uploaded documents
- **Storage**: Documents stored with `scope_type='global'` and `scope_id='global'`

#### 3. **Memory Tools**
- **Active Conversations**: View all running chats
- **Scope Selection**: Dropdown to select conversation by scope
- **Reset Memory**: Clear conversation context for a specific scope
- **Channel/Thread Names**: Display friendly names instead of IDs

#### 4. **Running Chats View**
- **Two Views**:
  - **Chat List**: Shows all active conversations with metadata
  - **Summary View**: Shows conversation summaries
- **Features**:
  - View message count
  - View last summarized timestamp
  - Expand to see full conversation history
  - Reset individual sessions
  - Reset all sessions (with confirmation)
- **Filtering**: Shows chats with messages OR summaries

#### 5. **Login System**
- **Email/Password**: Secure authentication
- **Error Handling**: Clear error messages for wrong credentials
- **Loading States**: Visual feedback during login
- **Session Management**: Token-based session storage

---

## 🔧 Technical Details

### Database Tables
1. **`guild_config`**: Allowed channels per server
2. **`conversation_messages`**: Raw message storage
3. **`thread_summaries`**: Conversation summaries and metadata
4. **`documents`**: Document metadata
5. **`document_chunks`**: Text chunks with embeddings
6. **`agent_configs`**: Agent system prompts and settings
7. **`private_thread_ownership`**: Private thread ownership mapping

### Environment Variables
- `DISCORD_TOKEN`: Discord bot token
- `OPENAI_API_KEY`: OpenAI API key
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_KEY`: Supabase service role key
- `AI_API_URL`: AI API endpoint (optional, defaults to OpenAI)
- `AI_MODEL`: AI model name (optional, defaults to gpt-3.5-turbo)
- `ADMIN_EMAIL`: Admin web interface email
- `ADMIN_PASSWORD`: Admin web interface password

### File Structure
```
src/
 ├── index.js              # Entry point
 ├── discord.js            # Discord client and message handling
 ├── ai.js                 # AI API integration
 ├── messageStore.js       # Message storage
 ├── threadSummary.js      # Summary management
 ├── summarizer.js         # Auto-summarization
 ├── rules.js              # Channel allow-list rules
 ├── channelStore.js       # Channel management
 ├── threadContext.js      # Thread scope resolution
 ├── knowledgeStore.js     # RAG document storage/retrieval
 ├── embeddings.js         # Embedding generation
 ├── documentParser.js     # PDF text extraction
 ├── agentConfigStore.js   # Agent configuration
 ├── permissions.js        # Permission helpers
 ├── supabase.js           # Supabase client
 └── config.js             # Configuration
```

---

## 📝 Usage Examples

### Setting Up a Channel
```
User: @YourBot use-channel
Bot: ✅ This channel (#general) is now set as an allowed channel for this server. (1 channel total)
```

### Regular Chat
```
User: @YourBot What is the capital of France?
Bot: The capital of France is Paris.
```

### Private Thread
```
User: @YourBot private
Bot: 🔒 This is your private chat, @User. Only your messages affect memory here...
User: @YourBot Tell me a secret
Bot: [Response in private thread, isolated from other users]
```

### Document Upload
```
User: [Attaches document.pdf]
Bot: 📄 Processing document... This may take a moment.
Bot: ✅ Document received and indexed: **document.pdf** (45 chunks)
```

### List Channels
```
User: @YourBot list-channels
Bot: 📋 Allowed channels for this server:
     #general
     #ai-test
     (2 channels total)
```

---

## 🚀 Deployment

### Backend (Discord Bot)
- **Platform**: Railway, Render, or any Node.js hosting
- **Requirements**: Node.js 18+, persistent storage (Supabase)
- **Start Command**: `node src/index.js`

### Frontend (Admin Web)
- **Platform**: Vercel (recommended) or any Next.js hosting
- **Requirements**: Next.js 15+, environment variables
- **Build Command**: `npm run build`

See `DEPLOYMENT.md` for detailed deployment instructions.

---

## 📞 Support

For issues or questions:
1. Check the debug command: `@YourBot debug`
2. Review server logs
3. Check Supabase connection
4. Verify environment variables

---

**Last Updated**: Based on current codebase analysis
**Version**: Production-ready with admin web interface
