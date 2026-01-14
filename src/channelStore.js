/**
 * Channel store backed by Supabase database
 * 
 * Stores allowed channels per guild in the guild_config table.
 * Multiple channels are stored as a JSON array in the allowed_channel_id field.
 */

import { supabase } from './supabase.js';

/**
 * Add an allowed channel for a guild
 * @param {string} guildId - The Discord guild (server) ID
 * @param {string} channelId - The Discord channel ID to allow
 * @returns {Promise<boolean>} - True if channel was added, false if it already exists
 */
export async function addAllowedChannel(guildId, channelId) {
  if (!guildId || !channelId) {
    throw new Error('guildId and channelId are required');
  }

  if (!supabase) {
    throw new Error('Supabase client not initialized. Check your .env file.');
  }

  const normalizedGuildId = String(guildId);
  const normalizedChannelId = String(channelId);

  try {
    // Get current allowed channels
    const { data: existing, error: fetchError } = await supabase
      .from('guild_config')
      .select('allowed_channel_id')
      .eq('guild_id', normalizedGuildId)
      .maybeSingle(); // Use maybeSingle() instead of single() to handle no rows gracefully

    let currentChannels = [];
    
    // Handle case where no record exists (first time adding a channel)
    if (fetchError && fetchError.code !== 'PGRST116') {
      // PGRST116 is "no rows returned" which is fine for first-time use
      console.warn('⚠️  Error fetching existing channels:', fetchError);
    }
    
    if (existing && existing.allowed_channel_id) {
      try {
        // Try to parse as JSON array
        currentChannels = JSON.parse(existing.allowed_channel_id);
        if (!Array.isArray(currentChannels)) {
          // If it's a single channel ID (legacy format), convert to array
          currentChannels = [existing.allowed_channel_id];
        }
      } catch {
        // If parsing fails, treat as single channel ID
        currentChannels = [existing.allowed_channel_id];
      }
    }

    // Check if channel already exists
    if (currentChannels.includes(normalizedChannelId)) {
      console.log(`ℹ️  Channel ${normalizedChannelId} already allowed for guild ${normalizedGuildId}`);
      return false;
    }

    // Add the new channel
    currentChannels.push(normalizedChannelId);
    const channelsJson = JSON.stringify(currentChannels);

    // Upsert the configuration
    const { error: upsertError } = await supabase
      .from('guild_config')
      .upsert({
        guild_id: normalizedGuildId,
        allowed_channel_id: channelsJson,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'guild_id'
      });

    if (upsertError) {
      throw upsertError;
    }

    console.log(`✅ Added allowed channel ${normalizedChannelId} for guild ${normalizedGuildId} (Total: ${currentChannels.length})`);
    return true;
  } catch (error) {
    console.error('❌ Error adding allowed channel:', error);
    throw error;
  }
}

/**
 * Remove an allowed channel for a guild
 * @param {string} guildId - The Discord guild (server) ID
 * @param {string} channelId - The Discord channel ID to remove
 * @returns {Promise<boolean>} - True if channel was removed, false if it didn't exist
 */
export async function removeAllowedChannel(guildId, channelId) {
  if (!guildId || !channelId) {
    throw new Error('guildId and channelId are required');
  }

  if (!supabase) {
    throw new Error('Supabase client not initialized. Check your .env file.');
  }

  const normalizedGuildId = String(guildId);
  const normalizedChannelId = String(channelId);

  try {
    // Get current allowed channels
    const { data: existing, error: fetchError } = await supabase
      .from('guild_config')
      .select('allowed_channel_id')
      .eq('guild_id', normalizedGuildId)
      .maybeSingle(); // Use maybeSingle() to handle no rows gracefully

    if (fetchError) {
      if (fetchError.code !== 'PGRST116') { // PGRST116 is "no rows returned" which is fine
        console.error('❌ Error fetching channels for removal:', fetchError);
      }
      return false;
    }

    if (!existing || !existing.allowed_channel_id) {
      return false;
    }

    let currentChannels = [];
    try {
      currentChannels = JSON.parse(existing.allowed_channel_id);
      if (!Array.isArray(currentChannels)) {
        currentChannels = [existing.allowed_channel_id];
      }
    } catch {
      currentChannels = [existing.allowed_channel_id];
    }

    // Check if channel exists
    if (!currentChannels.includes(normalizedChannelId)) {
      return false;
    }

    // Remove the channel
    currentChannels = currentChannels.filter(id => id !== normalizedChannelId);

    if (currentChannels.length === 0) {
      // Delete the row if no channels remain
      const { error: deleteError } = await supabase
        .from('guild_config')
        .delete()
        .eq('guild_id', normalizedGuildId);

      if (deleteError) {
        throw deleteError;
      }
    } else {
      // Update with remaining channels
      const channelsJson = JSON.stringify(currentChannels);
      const { error: updateError } = await supabase
        .from('guild_config')
        .update({
          allowed_channel_id: channelsJson,
          updated_at: new Date().toISOString()
        })
        .eq('guild_id', normalizedGuildId);

      if (updateError) {
        throw updateError;
      }
    }

    console.log(`✅ Removed allowed channel ${normalizedChannelId} for guild ${normalizedGuildId}`);
    return true;
  } catch (error) {
    console.error('❌ Error removing allowed channel:', error);
    throw error;
  }
}

/**
 * Check if a channel is allowed for a guild
 * @param {string} guildId - The Discord guild (server) ID
 * @param {string} channelId - The Discord channel ID to check
 * @returns {Promise<boolean>} - True if the channel is allowed, false otherwise
 */
export async function isChannelAllowed(guildId, channelId) {
  if (!guildId || !channelId) {
    return false;
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - returning false for channel check');
    return false;
  }

  const normalizedGuildId = String(guildId);
  const normalizedChannelId = String(channelId);

  try {
    const { data, error } = await supabase
      .from('guild_config')
      .select('allowed_channel_id')
      .eq('guild_id', normalizedGuildId)
      .maybeSingle(); // Use maybeSingle() to handle no rows gracefully

    if (error) {
      // Log error but don't throw - return false
      if (error.code !== 'PGRST116') { // PGRST116 is "no rows returned" which is fine
        console.error('❌ Error checking if channel is allowed:', error);
      }
      return false;
    }

    if (!data || !data.allowed_channel_id) {
      return false;
    }

    let allowedChannels = [];
    try {
      allowedChannels = JSON.parse(data.allowed_channel_id);
      if (!Array.isArray(allowedChannels)) {
        allowedChannels = [data.allowed_channel_id];
      }
    } catch {
      allowedChannels = [data.allowed_channel_id];
    }

    return allowedChannels.includes(normalizedChannelId);
  } catch (error) {
    console.error('❌ Error checking if channel is allowed:', error);
    return false;
  }
}

/**
 * Get all allowed channels for a guild
 * @param {string} guildId - The Discord guild (server) ID
 * @returns {Promise<string[]>} - Array of allowed channel IDs, or empty array if none set
 */
export async function getAllowedChannels(guildId) {
  if (!guildId) {
    return [];
  }

  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - returning empty array');
    return [];
  }

  const normalizedGuildId = String(guildId);

  try {
    const { data, error } = await supabase
      .from('guild_config')
      .select('allowed_channel_id')
      .eq('guild_id', normalizedGuildId)
      .maybeSingle(); // Use maybeSingle() to handle no rows gracefully

    if (error) {
      // Log error but don't throw - return empty array
      if (error.code !== 'PGRST116') { // PGRST116 is "no rows returned" which is fine
        console.error('❌ Error getting allowed channels:', error);
      }
      return [];
    }

    if (!data || !data.allowed_channel_id) {
      return [];
    }

    try {
      const channels = JSON.parse(data.allowed_channel_id);
      if (Array.isArray(channels)) {
        return channels;
      }
      return [data.allowed_channel_id];
    } catch {
      return [data.allowed_channel_id];
    }
  } catch (error) {
    console.error('❌ Error getting allowed channels:', error);
    return [];
  }
}

/**
 * Get the count of allowed channels for a guild
 * @param {string} guildId - The Discord guild (server) ID
 * @returns {Promise<number>} - Number of allowed channels
 */
export async function getAllowedChannelCount(guildId) {
  if (!guildId) {
    return 0;
  }

  const channels = await getAllowedChannels(guildId);
  return channels.length;
}

/**
 * Get all stored data (for debugging)
 * @returns {Promise<Object>} - Map of all guilds and their allowed channels
 */
export async function getAllStoredData() {
  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - cannot get stored data');
    return { error: 'Supabase not initialized' };
  }

  try {
    const { data, error } = await supabase
      .from('guild_config')
      .select('guild_id, allowed_channel_id');

    if (error) {
      console.error('❌ Error fetching all stored data:', error);
      return { error: error.message, code: error.code };
    }

    if (!data || data.length === 0) {
      console.log('ℹ️  No guild config data found in database');
      return { message: 'No data found', count: 0 };
    }

    const result = {};
    for (const row of data) {
      try {
        if (row.allowed_channel_id) {
          const channels = JSON.parse(row.allowed_channel_id);
          result[row.guild_id] = Array.isArray(channels) ? channels : [row.allowed_channel_id];
        } else {
          result[row.guild_id] = [];
        }
      } catch (parseError) {
        // If parsing fails, treat as single channel ID or empty
        result[row.guild_id] = row.allowed_channel_id ? [row.allowed_channel_id] : [];
      }
    }

    console.log(`✅ Retrieved ${Object.keys(result).length} guild config(s) from database`);
    return result;
  } catch (error) {
    console.error('❌ Error getting all stored data:', error);
    return { error: error.message, stack: error.stack };
  }
}
