/**
 * Memory system using rolling summary approach
 * 
 * ⚠️ DEPRECATED: This module is no longer used.
 * Replaced by thread-based memory system:
 * - messageStore.js - Raw message storage
 * - threadSummary.js - Thread summary management
 * - summarizer.js - Batch summarization
 * 
 * This file is kept for reference but should not be imported.
 * 
 * Old implementation backed by Supabase conversation_state table
 */

import { supabase } from './supabase.js';
import { config } from './config.js';
import { getAIResponse } from './ai.js';

const MAX_SUMMARY_LENGTH = 1500; // Maximum length of summary in characters

/**
 * Get the conversation summary for a channel
 * @param {string} channelId - The Discord channel ID
 * @returns {Promise<string>} - The conversation summary, or empty string if none exists
 */
export async function getSummary(channelId) {
  if (!channelId) {
    return '';
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - returning empty summary');
    return '';
  }

  const normalizedChannelId = String(channelId);

  try {
    const { data, error } = await supabase
      .from('conversation_state')
      .select('summary')
      .eq('channel_id', normalizedChannelId)
      .single();

    if (error || !data || !data.summary) {
      return '';
    }

    return data.summary || '';
  } catch (error) {
    console.error('❌ Error getting summary:', error);
    return '';
  }
}

/**
 * Generate a new summary using AI
 * @param {string} currentSummary - Current conversation summary
 * @param {string} userMessage - The user's message
 * @param {string} botReply - The bot's reply
 * @returns {Promise<string>} - New generated summary
 */
async function generateNewSummary(currentSummary, userMessage, botReply) {
  try {
    const summaryPrompt = `You are maintaining a conversation summary. 
Current summary: ${currentSummary || 'No previous conversation'}
New exchange:
User: ${userMessage}
Bot: ${botReply}

Generate a concise summary (under ${MAX_SUMMARY_LENGTH} characters) that captures the key points of this conversation. 
If the current summary exists, merge it with the new exchange. 
Keep it focused and relevant.`;

    const newSummary = await getAIResponse({
      systemInstructions: 'You are a conversation summarizer. Create concise, informative summaries.',
      summary: '',
      userMessage: summaryPrompt,
    });

    // Ensure summary doesn't exceed max length
    if (newSummary && newSummary.length > MAX_SUMMARY_LENGTH) {
      return newSummary.slice(0, MAX_SUMMARY_LENGTH);
    }

    return newSummary || '';
  } catch (error) {
    console.error('❌ Error generating summary with AI:', error);
    // Fallback to simple concatenation if AI fails
    const fallback = currentSummary 
      ? `${currentSummary}\n\nUser: ${userMessage}\nBot: ${botReply}`
      : `User: ${userMessage}\nBot: ${botReply}`;
    
    // Truncate fallback if too long
    if (fallback.length > MAX_SUMMARY_LENGTH) {
      return fallback.slice(-MAX_SUMMARY_LENGTH);
    }
    
    return fallback;
  }
}

/**
 * Update the conversation summary for a channel
 * Uses AI to generate a new summary instead of simple concatenation
 * @param {string} channelId - The Discord channel ID
 * @param {string} userMessage - The user's message
 * @param {string} botReply - The bot's reply
 * @returns {Promise<void>}
 */
export async function updateSummary(channelId, userMessage, botReply) {
  if (!channelId) {
    return;
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - cannot update summary');
    return;
  }

  const normalizedChannelId = String(channelId);

  try {
    // Get current summary
    const currentSummary = await getSummary(normalizedChannelId);

    // Generate new summary using AI
    const newSummary = await generateNewSummary(currentSummary, userMessage, botReply);

    // Upsert the summary
    const { error } = await supabase
      .from('conversation_state')
      .upsert({
        channel_id: normalizedChannelId,
        summary: newSummary,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'channel_id'
      });

    if (error) {
      throw error;
    }

    console.log(`✅ Updated summary for channel ${normalizedChannelId} (length: ${newSummary.length})`);
  } catch (error) {
    console.error('❌ Error updating summary:', error);
    // Don't throw - allow conversation to continue even if summary update fails
  }
}

/**
 * Clear the summary for a channel (useful for testing)
 * @param {string} channelId - The Discord channel ID
 * @returns {Promise<void>}
 */
export async function clearSummary(channelId) {
  if (!channelId || !supabase) {
    return;
  }

  const normalizedChannelId = String(channelId);

  try {
    const { error } = await supabase
      .from('conversation_state')
      .delete()
      .eq('channel_id', normalizedChannelId);

    if (error) {
      throw error;
    }

    console.log(`✅ Cleared summary for channel ${normalizedChannelId}`);
  } catch (error) {
    console.error('❌ Error clearing summary:', error);
  }
}
