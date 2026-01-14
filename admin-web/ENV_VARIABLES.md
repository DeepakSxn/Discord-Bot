# Environment Variables

Copy these to your `.env` file in the `admin-web` directory:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_supabase_service_role_key

# OpenAI API (Required for RAG - Document Embeddings)
OPENAI_API_KEY=sk-your_openai_api_key_here

# Admin Authentication
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_password_here
```

## Required Variables

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL (starts with `https://`)
- `SUPABASE_SERVICE_KEY` - Your Supabase service role key (⚠️ Keep this secret!)
- `OPENAI_API_KEY` - **Required for RAG** - Used to generate embeddings for document chunks (see explanation below)
- `ADMIN_EMAIL` - Email address for admin login
- `ADMIN_PASSWORD` - Password for admin login

## Why OpenAI API Key?

The `OPENAI_API_KEY` is required for **RAG (Retrieval-Augmented Generation)** functionality:

### How RAG Works:

1. **Document Upload**: When you upload a PDF through the admin interface:
   - ✅ Text is extracted from the PDF
   - ✅ Text is chunked into smaller pieces (900 chars each)
   - ❌ **Embeddings are generated** (requires OpenAI API) - converts text to vectors
   - ❌ **Chunks are stored** with their embeddings in the database

2. **When Users Ask Questions**:
   - Bot generates an embedding for the user's question
   - Bot searches for similar document chunks using **vector similarity search**
   - Bot includes relevant chunks in the AI context
   - AI generates answer using both the question AND relevant document content

### Without OpenAI API Key:
- ❌ Documents cannot be processed (no embeddings = no searchable knowledge)
- ❌ RAG won't work (bot can't find relevant information from documents)
- ✅ Bot can still respond using conversation memory and system prompts

### Cost:
- OpenAI embeddings are very cheap (~$0.0001 per 1K tokens)
- For a typical PDF (100 pages), embedding costs are usually < $0.01
- You only pay for embeddings when uploading documents, not for queries

**Get your API key**: https://platform.openai.com/api-keys

## Security Notes

- Never commit `.env` file to Git
- Use strong passwords in production
- Consider using environment variable management in your hosting platform (Vercel, etc.)
