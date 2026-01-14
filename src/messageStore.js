/**
 * Message storage module
 * Stores raw conversation messages in Supabase
 * No summarization - just append-only truth
 */

import { supabase } from './supabase.js';

/**
 * Get thread ID from Discord message
 * Uses Discord thread if present, otherwise falls back to channel
 * @param {import('discord.js').Message} message - The Discord message object
 * @returns {string} - Thread ID (thread.id or channel.id)
 */
export function getThreadId(message) {
  // If message is in a thread, use thread ID
  if (message.thread) {
    return String(message.thread.id);
  }
  // Otherwise, use channel ID as thread ID
  return String(message.channel.id);
}

/**
 * Add a message to the conversation store
 * @param {string} threadId - The thread ID (thread.id or channel.id)
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {string} role - Message role: 'user' or 'assistant'
 * @param {string} content - Message content
 * @returns {Promise<void>}
 */
export async function addMessage(threadId, scopeType, scopeId, role, content) {
  if (!threadId || !scopeType || !scopeId || !role || !content) {
    throw new Error('threadId, scopeType, scopeId, role, and content are required');
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - cannot store message');
    return;
  }

  if (scopeType !== 'shared' && scopeType !== 'private') {
    throw new Error('scopeType must be "shared" or "private"');
  }

  if (role !== 'user' && role !== 'assistant') {
    throw new Error('role must be "user" or "assistant"');
  }

  const normalizedThreadId = String(threadId);
  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const trimmedContent = String(content).trim();

  if (trimmedContent.length === 0) {
    console.warn('⚠️  Attempted to store empty message');
    return;
  }

  try {
    const { error } = await supabase
      .from('conversation_messages')
      .insert({
        thread_id: normalizedThreadId,
        scope_type: normalizedScopeType,
        scope_id: normalizedScopeId,
        role: role,
        content: trimmedContent,
        created_at: new Date().toISOString()
      });

    if (error) {
      throw error;
    }

    // Removed duplicate log - logging is done in discord.js
  } catch (error) {
    console.error('❌ Error storing message:', error);
    throw error;
  }
}

/**
 * Get recent messages for a scope
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {number} limit - Maximum number of messages to retrieve (default: 10)
 * @returns {Promise<Array<{role: string, content: string, created_at: string}>>} - Array of messages, ordered by created_at ASC (oldest → newest)
 */
export async function getRecentMessages(scopeType, scopeId, limit = 10) {
  if (!scopeType || !scopeId) {
    return [];
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - returning empty messages');
    return [];
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const messageLimit = Math.max(1, Math.min(limit, 100)); // Clamp between 1 and 100

  try {
    const { data, error } = await supabase
      .from('conversation_messages')
      .select('role, content, created_at')
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      // Get the latest N messages, then sort oldest → newest in memory
      .order('created_at', { ascending: false })
      .limit(messageLimit);

    if (error) {
      throw error;
    }

    // Return in chronological order (oldest → newest)
    return (data || []).slice().reverse();
  } catch (error) {
    console.error('❌ Error getting recent messages:', error);
    return [];
  }
}

/**
 * Get message count since last summary for a thread
 * This counts messages after the last_summarized_at timestamp
 * @param {string} threadId - The thread ID
 * @returns {Promise<number>} - Number of messages since last summary
 */
export async function getMessageCountSinceLastSummary(threadId) {
  if (!threadId || !supabase) {
    return 0;
  }

  const normalizedThreadId = String(threadId);

  try {
    // First, get the last summary timestamp
    const { data: summaryData } = await supabase
      .from('thread_summaries')
      .select('last_summarized_at')
      .eq('thread_id', normalizedThreadId)
      .single();

    const lastSummarizedAt = summaryData?.last_summarized_at;

    // Count messages after last summary (or all messages if no summary exists)
    let query = supabase
      .from('conversation_messages')
      .select('id', { count: 'exact', head: true })
      .eq('thread_id', normalizedThreadId);

    if (lastSummarizedAt) {
      query = query.gt('created_at', lastSummarizedAt);
    }

    const { count, error } = await query;

    if (error) {
      throw error;
    }

    return count || 0;
  } catch (error) {
    console.error('❌ Error getting message count:', error);
    return 0;
  }
}

/**
 * Get messages for summarization (last N messages)
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {number} limit - Number of messages to retrieve (default: 50)
 * @returns {Promise<Array<{role: string, content: string, created_at: string}>>} - Array of messages
 */
export async function getMessagesForSummarization(scopeType, scopeId, limit = 50) {
  if (!scopeType || !scopeId) {
    return [];
  }

  if (!supabase) {
    return [];
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const messageLimit = Math.max(1, Math.min(limit, 200)); // Clamp between 1 and 200

  try {
    const { data, error } = await supabase
      .from('conversation_messages')
      .select('role, content, created_at')
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      .order('created_at', { ascending: true })
      .limit(messageLimit);

    if (error) {
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('❌ Error getting messages for summarization:', error);
    return [];
  }
}
