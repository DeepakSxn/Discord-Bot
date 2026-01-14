/**
 * AI backend for generating responses using LLM API
 * Supports new thread-based memory model with layered context
 */

import fetch from 'node-fetch';
import { config } from './config.js';

/**
 * Get AI response from LLM API
 * New structure: System Instructions + Thread Summary + Knowledge Context + Recent Messages + Current Message
 * @param {Object} params - Parameters for AI response
 * @param {string} params.systemInstructions - System instructions for the AI
 * @param {string} params.threadSummary - Thread summary (long-term memory)
 * @param {Array<{content: string}>} params.knowledgeChunks - Retrieved knowledge chunks (RAG)
 * @param {Array<{role: string, content: string}>} params.recentMessages - Recent messages (short-term precision)
 * @param {string} params.userMessage - The current user's message
 * @returns {Promise<string>} - The AI's response text
 */
export async function getAIResponse({ 
  systemInstructions, 
  threadSummary = '', 
  knowledgeChunks = [],
  recentMessages = [], 
  userMessage 
}) {
  try {
    // Build the messages array for the API
    const messages = [];

    // Determine if we have knowledge / recent messages / summary
    const hasKnowledge = Array.isArray(knowledgeChunks) && knowledgeChunks.length > 0;
    const hasRecentMessages = Array.isArray(recentMessages) && recentMessages.length > 0;
    const hasSummary = Boolean(threadSummary && threadSummary.trim().length > 0);

    // Base system prompt: use DB-provided prompt if available, otherwise fallback to config.systemInstructions
    let baseSystemPrompt =
      (systemInstructions && systemInstructions.trim().length > 0)
        ? systemInstructions.trim()
        : (config.systemInstructions || '').trim();

    // Start system content from the DB-configured prompt only
    let systemContent = baseSystemPrompt;

    // Append thread summary, knowledge context, and recent messages
    if (hasSummary) {
      systemContent += `\n\n==============================\nTHREAD SUMMARY (Conversation context)\n==============================\n${threadSummary}`;
    }

    if (hasKnowledge) {
      const knowledgeText = knowledgeChunks
        .map((chunk, index) => `--- Document Chunk ${index + 1} ---\n${chunk.content}`)
        .join('\n\n');
      systemContent += `\n\n==============================\nKNOWLEDGE CONTEXT (RAG)\n==============================\n${knowledgeText}`;
    }

    if (hasRecentMessages) {
      // Count user vs assistant messages for context
      const userMsgCount = recentMessages.filter(msg => msg.role === 'user').length;
      const assistantMsgCount = recentMessages.filter(msg => msg.role === 'assistant').length;
      
      const recentMessagesText = recentMessages
        .map((msg, index) => {
          const roleLabel = msg.role === 'user' ? 'User' : 'Assistant';
          return `${roleLabel}: ${msg.content}`;
        })
        .join('\n\n');
      
      systemContent += `\n\n==============================\nRECENT MESSAGES (Last ${recentMessages.length} messages: ${userMsgCount} from user, ${assistantMsgCount} from assistant)\n==============================\n${recentMessagesText}`;
    }

    // Add system message with all context
    messages.push({
      role: 'system',
      content: systemContent,
    });

    // User message: just the cleaned user question
    const userPrompt = String(userMessage || '').trim();

    messages.push({
      role: 'user',
      content: userPrompt,
    });

    // Debug: log the full prompt structure
    try {
      console.log('\n🧠 [FULL PROMPT STRUCTURE]');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📋 System Content Length: ${systemContent.length} chars`);
      console.log(`📚 Has Knowledge Context: ${hasKnowledge ? `Yes (${knowledgeChunks.length} chunks)` : 'No'}`);
      console.log(`💬 Has Recent Messages: ${hasRecentMessages ? `Yes (${recentMessages.length} messages)` : 'No'}`);
      console.log(`📝 Has Thread Summary: ${hasSummary ? `Yes (${threadSummary.length} chars)` : 'No'}`);
      console.log(`📤 User Prompt Length: ${userPrompt.length} chars`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      
      // Show preview of system content (first 1500 chars)
      const previewLength = 5000;
      const systemPreview = systemContent.length > previewLength
        ? systemContent.slice(0, previewLength) + '\n\n...[truncated]...'
        : systemContent;
      console.log('\n📄 [SYSTEM PROMPT PREVIEW]\n', systemPreview);
      console.log('\n📄 [USER PROMPT]\n', userPrompt);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    } catch (e) {
      console.warn('⚠️ Failed to log prompt structure:', e);
    }

    // Make API request
    const response = await fetch(config.aiApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: config.aiModel,
        messages: messages,
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();

    // Extract the response text
    if (data.choices && data.choices.length > 0 && data.choices[0].message) {
      return data.choices[0].message.content.trim();
    }

    throw new Error('Unexpected API response format');
  } catch (error) {
    console.error('❌ Error calling AI API:', error);
    throw error;
  }
}
