/**
 * Thread summary management module
 * Handles thread summaries stored in Supabase
 * Uses scope_type and scope_id for isolation
 */

import { supabase } from './supabase.js';

/**
 * Get the thread summary
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @returns {Promise<string>} - The thread summary, or empty string if none exists
 */
export async function getThreadSummary(scopeType, scopeId) {
  if (!scopeType || !scopeId || !supabase) {
    return '';
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);

  try {
    const { data, error } = await supabase
      .from('thread_summaries')
      .select('summary')
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      .single();

    if (error || !data || !data.summary) {
      return '';
    }

    return data.summary || '';
  } catch (error) {
    console.error('❌ Error getting thread summary:', error);
    return '';
  }
}

/**
 * Update the thread summary
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {string} threadId - The Discord thread ID (for reference)
 * @param {string} summary - The new summary text
 * @param {string} channelName - Optional: Channel name for display
 * @param {string} threadName - Optional: Thread name for display
 * @param {string} guildId - Optional: Guild ID for display
 * @returns {Promise<void>}
 */
export async function updateThreadSummary(scopeType, scopeId, threadId, summary, channelName = null, threadName = null, guildId = null) {
  if (!scopeType || !scopeId || !supabase) {
    return;
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const normalizedThreadId = String(threadId || '');
  const trimmedSummary = String(summary || '').trim();
  
  // Extract guild_id from scope_id if not provided (format: "GUILD_ID:CHANNEL_OR_USER_ID")
  let normalizedGuildId = guildId ? String(guildId) : null;
  if (!normalizedGuildId && normalizedScopeId.includes(':')) {
    normalizedGuildId = normalizedScopeId.split(':')[0];
  }

  try {
    const updateData = {
      thread_id: normalizedThreadId,
      scope_type: normalizedScopeType,
      scope_id: normalizedScopeId,
      summary: trimmedSummary,
      last_summarized_at: new Date().toISOString(),
      message_count: 0 // Reset after summarization
    };

    // Add optional fields if provided
    if (channelName) {
      updateData.channel_name = String(channelName);
    }
    if (threadName) {
      updateData.thread_name = String(threadName);
    }
    if (normalizedGuildId) {
      updateData.guild_id = normalizedGuildId;
    }

    const { error } = await supabase
      .from('thread_summaries')
      .upsert(updateData, {
        onConflict: 'scope_type,scope_id'
      });

    if (error) {
      throw error;
    }

    console.log(`✅ Updated summary for ${normalizedScopeType} scope ${normalizedScopeId}`);
  } catch (error) {
    console.error('❌ Error updating thread summary:', error);
    throw error;
  }
}

/**
 * Increment message count for a scope
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @param {string} threadId - The Discord thread ID (for reference)
 * @param {string} channelName - Optional: Channel name for display
 * @param {string} threadName - Optional: Thread name for display
 * @param {string} guildId - Optional: Guild ID for display
 * @returns {Promise<number>} - The new message count
 */
export async function incrementMessageCount(scopeType, scopeId, threadId, channelName = null, threadName = null, guildId = null) {
  if (!scopeType || !scopeId || !supabase) {
    return 0;
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const normalizedThreadId = String(threadId || '');
  
  // Extract guild_id from scope_id if not provided (format: "GUILD_ID:CHANNEL_OR_USER_ID")
  let normalizedGuildId = guildId ? String(guildId) : null;
  if (!normalizedGuildId && normalizedScopeId.includes(':')) {
    normalizedGuildId = normalizedScopeId.split(':')[0];
  }

  try {
    // First, try to get existing record
    const { data: existing } = await supabase
      .from('thread_summaries')
      .select('message_count')
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      .single();

    const currentCount = existing?.message_count || 0;
    const newCount = currentCount + 1;

    const updateData = {
      thread_id: normalizedThreadId,
      scope_type: normalizedScopeType,
      scope_id: normalizedScopeId,
      message_count: newCount
    };

    // Add optional fields if provided (to keep names updated)
    if (channelName) {
      updateData.channel_name = String(channelName);
    }
    if (threadName) {
      updateData.thread_name = String(threadName);
    }
    if (normalizedGuildId) {
      updateData.guild_id = normalizedGuildId;
    }

    // Upsert with incremented count
    const { error } = await supabase
      .from('thread_summaries')
      .upsert(updateData, {
        onConflict: 'scope_type,scope_id'
      });

    if (error) {
      throw error;
    }

    return newCount;
  } catch (error) {
    console.error('❌ Error incrementing message count:', error);
    // Try to create new record if it doesn't exist
    try {
      const insertData = {
        thread_id: normalizedThreadId,
        scope_type: normalizedScopeType,
        scope_id: normalizedScopeId,
        message_count: 1
      };

      if (channelName) {
        insertData.channel_name = String(channelName);
      }
      if (threadName) {
        insertData.thread_name = String(threadName);
      }
      if (normalizedGuildId) {
        insertData.guild_id = normalizedGuildId;
      }

      const { error: insertError } = await supabase
        .from('thread_summaries')
        .insert(insertData);

      if (insertError) {
        throw insertError;
      }
      return 1;
    } catch (insertErr) {
      console.error('❌ Error creating thread summary record:', insertErr);
      return 0;
    }
  }
}

/**
 * Reset message count for a scope (after summarization)
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @returns {Promise<void>}
 */
export async function resetMessageCount(scopeType, scopeId) {
  if (!scopeType || !scopeId || !supabase) {
    return;
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);

  try {
    const { error } = await supabase
      .from('thread_summaries')
      .update({
        message_count: 0
      })
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId);

    if (error) {
      throw error;
    }

    console.log(`✅ Reset message count for ${normalizedScopeType} scope ${normalizedScopeId}`);
  } catch (error) {
    console.error('❌ Error resetting message count:', error);
    // Don't throw - this is not critical
  }
}

/**
 * Get current message count for a scope
 * @param {string} scopeType - Scope type: 'shared' or 'private'
 * @param {string} scopeId - Scope ID (channel ID for shared, user ID for private)
 * @returns {Promise<number>} - Current message count
 */
export async function getMessageCount(scopeType, scopeId) {
  if (!scopeType || !scopeId || !supabase) {
    return 0;
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);

  try {
    const { data, error } = await supabase
      .from('thread_summaries')
      .select('message_count')
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      .single();

    if (error || !data) {
      return 0;
    }

    return data.message_count || 0;
  } catch (error) {
    console.error('❌ Error getting message count:', error);
    return 0;
  }
}
