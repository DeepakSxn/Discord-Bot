/**
 * Thread context utility
 * Determines memory scope (shared vs private) for a message
 * This ensures complete isolation between private and shared conversations
 */

import { supabase } from './supabase.js';

/**
 * Get thread context for a message
 * Determines if the conversation is shared (channel) or private (user)
 * @param {import('discord.js').Message} message - The Discord message object
 * @returns {Promise<{scopeType: string, scopeId: string, threadId: string}>} - Thread context
 */
export async function getThreadContext(message) {
  const guildId = message.guild ? String(message.guild.id) : 'dm';
  // Get thread ID (thread.id or channel.id)
  const threadId = message.thread ? String(message.thread.id) : String(message.channel.id);

  // Check if message is in a thread
  if (message.channel.isThread()) {
    const threadName = message.channel.name.toLowerCase();
    
    // Check if thread name starts with private chat indicator
    if (threadName.startsWith('🤖 private-chat') || threadName.startsWith('private-chat')) {
      // Verify ownership in database
      const isOwner = await isPrivateThreadOwner(message.channel.id, message.author.id);
      
      if (isOwner) {
        return {
          scopeType: 'private',
          // Scope is isolated per guild + user to avoid cross-guild leakage
          scopeId: `${guildId}:${String(message.author.id)}`,
          threadId: threadId
        };
      }
    }
    
    // Regular thread (not private) - use parent channel ID for shared scope
    // This ensures documents uploaded in the parent channel are accessible in threads
    const parentChannelId = message.channel.parentId || message.channel.id;
    console.log(`🧵 Regular thread detected: thread=${threadId}, parent channel=${parentChannelId}`);
    return {
      scopeType: 'shared',
      // Scope is per guild + channel to avoid accidental collisions
      scopeId: `${guildId}:${String(parentChannelId)}`, // Use parent channel ID, not thread ID
      threadId: threadId // Thread ID is still used for message storage
    };
  }

  // Default to shared scope (channel-based) - not in a thread
  return {
    scopeType: 'shared',
    scopeId: `${guildId}:${String(message.channel.id)}`,
    threadId: threadId
  };
}

/**
 * Check if a user owns a private thread
 * @param {string} threadId - The Discord thread ID
 * @param {string} userId - The Discord user ID
 * @returns {Promise<boolean>} - True if user owns the thread
 */
export async function isPrivateThreadOwner(threadId, userId) {
  if (!supabase) {
    return false;
  }

  const normalizedThreadId = String(threadId);
  const normalizedUserId = String(userId);

  try {
    const { data, error } = await supabase
      .from('private_thread_ownership')
      .select('user_id')
      .eq('thread_id', normalizedThreadId)
      .single();

    if (error || !data) {
      return false;
    }

    return data.user_id === normalizedUserId;
  } catch (error) {
    console.error('❌ Error checking thread ownership:', error);
    return false;
  }
}

/**
 * Register a private thread ownership
 * @param {string} threadId - The Discord thread ID
 * @param {string} userId - The Discord user ID
 * @param {string} guildId - The Discord guild ID
 * @returns {Promise<void>}
 */
export async function registerPrivateThread(threadId, userId, guildId) {
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }

  const normalizedThreadId = String(threadId);
  const normalizedUserId = String(userId);
  const normalizedGuildId = String(guildId);

  try {
    const { error } = await supabase
      .from('private_thread_ownership')
      .upsert({
        thread_id: normalizedThreadId,
        user_id: normalizedUserId,
        guild_id: normalizedGuildId,
        created_at: new Date().toISOString()
      }, {
        onConflict: 'thread_id'
      });

    if (error) {
      throw error;
    }

    console.log(`✅ Registered private thread ${normalizedThreadId} for user ${normalizedUserId}`);
  } catch (error) {
    console.error('❌ Error registering private thread:', error);
    throw error;
  }
}

/**
 * Get the thread key for database operations
 * Combines scope_type and scope_id for unique identification
 * @param {string} scopeType - 'shared' or 'private'
 * @param {string} scopeId - Channel ID or User ID
 * @returns {string} - Thread key
 */
export function getThreadKey(scopeType, scopeId) {
  return `${scopeType}:${scopeId}`;
}
