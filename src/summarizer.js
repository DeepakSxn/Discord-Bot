/**
 * Thread summarization module
 * Generates summaries using AI when message count threshold is reached
 */

import { getThreadSummary, updateThreadSummary, resetMessageCount, getMessageCount } from './threadSummary.js';
import { getMessagesForSummarization } from './messageStore.js';
import { getAIResponse } from './ai.js';

const SUMMARY_THRESHOLD = 10; // Summarize every N messages

/**
 * Check if summarization is needed and perform it if so
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {string} threadId - The Discord thread ID (for reference)
 * @param {string} channelName - Optional: Channel name for display
 * @param {string} threadName - Optional: Thread name for display
 * @param {string} guildId - Optional: Guild ID for display
 * @returns {Promise<boolean>} - True if summarization was performed
 */
export async function summarizeThreadIfNeeded(scopeType, scopeId, threadId, channelName = null, threadName = null, guildId = null) {
  if (!scopeType || !scopeId) {
    return false;
  }

  try {
    // Get current message count
    const messageCount = await getMessageCount(scopeType, scopeId);

    if (messageCount >= SUMMARY_THRESHOLD) {
      console.log(`📊 Summarization threshold reached (${messageCount} messages) for ${scopeType} scope ${scopeId}`);
      await summarizeThread(scopeType, scopeId, threadId, channelName, threadName, guildId);
      return true;
    }

    return false;
  } catch (error) {
    console.error('❌ Error checking if summarization needed:', error);
    return false;
  }
}

/**
 * Summarize a scope
 * Fetches existing summary, recent messages, and generates a new summary
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {string} threadId - The Discord thread ID (for reference)
 * @param {string} channelName - Optional: Channel name for display
 * @param {string} threadName - Optional: Thread name for display
 * @param {string} guildId - Optional: Guild ID for display
 * @returns {Promise<string>} - The new summary
 */
export async function summarizeThread(scopeType, scopeId, threadId, channelName = null, threadName = null, guildId = null) {
  if (!scopeType || !scopeId) {
    throw new Error('scopeType and scopeId are required');
  }

  console.log(`📝 Starting summarization for ${scopeType} scope ${scopeId}...`);

  try {
    // Get existing summary (if any)
    const existingSummary = await getThreadSummary(scopeType, scopeId);
    console.log(`📝 Existing summary length: ${existingSummary.length} characters`);

    // Get last 50 messages for summarization
    const messages = await getMessagesForSummarization(scopeType, scopeId, SUMMARY_THRESHOLD);
    console.log(`📝 Found ${messages.length} messages to summarize`);

    if (messages.length === 0) {
      console.warn('⚠️  No messages to summarize');
      return '';
    }

    // Format messages for AI
    const messagesText = messages
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n\n');

    // Create summarization prompt
    const summaryPrompt = `You are creating a conversation summary. 

${existingSummary ? `Previous summary:\n${existingSummary}\n\n` : 'This is the first summary for this conversation.\n\n'}
Recent conversation (last ${messages.length} messages):\n\n${messagesText}

Create a concise summary (under 1500 characters) that captures:
- Key goals and objectives discussed
- Important decisions made
- Open questions or unresolved topics
- Important facts and context
- Overall conversation flow

If a previous summary exists, merge it with the new information. Keep it focused and actionable.`;

    // Generate summary using AI
    const newSummary = await getAIResponse({
      systemInstructions: 'You are a conversation summarizer. Create concise, informative summaries that preserve important context and decisions.',
      threadSummary: '', // Don't pass summary here, it's in the prompt
      recentMessages: [],
      userMessage: summaryPrompt,
    });

    if (!newSummary || newSummary.trim().length === 0) {
      throw new Error('AI returned empty summary');
    }

    // Ensure summary doesn't exceed max length
    const finalSummary = newSummary.trim().slice(0, 1500);

    // Update summary in database - pass names for admin UI
    await updateThreadSummary(scopeType, scopeId, threadId, finalSummary, channelName, threadName, guildId);

    // Reset message count
    await resetMessageCount(scopeType, scopeId);

    console.log(`✅ Summarization complete for ${scopeType} scope ${scopeId} (${finalSummary.length} characters)`);
    return finalSummary;
  } catch (error) {
    console.error('❌ Error summarizing thread:', error);
    throw error;
  }
}

/**
 * Get the summarization threshold
 * @returns {number} - The message count threshold for summarization
 */
export function getSummaryThreshold() {
  return SUMMARY_THRESHOLD;
}
