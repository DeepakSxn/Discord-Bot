/**
 * Rules engine for determining when the bot should respond
 */

import { isChannelAllowed, getAllowedChannelCount } from './channelStore.js';
import { isPrivateThreadOwner } from './threadContext.js';

/**
 * Check if the bot should respond to a message
 * @param {import('discord.js').Message} message - The Discord message object
 * @returns {Promise<boolean>} - True if the bot should respond, false otherwise
 */
export async function shouldRespond(message) {
  // Check if message is in a guild (server)
  if (!message.guild) {
    return false;
  }

  const guildId = message.guild.id;
  const channelId = message.channel.id;

  // Check if message is in a private thread
  if (message.channel.isThread()) {
    const threadName = message.channel.name.toLowerCase();
    
    // Check if it's a private thread
    if (threadName.startsWith('🤖 private-chat') || threadName.startsWith('private-chat')) {
      // Only allow thread creator to interact
      const isOwner = await isPrivateThreadOwner(message.channel.id, message.author.id);
      
      if (!isOwner) {
        // Politely reject other users
        try {
          await message.reply('🔒 This is a private chat. Only the thread creator can interact with the bot here.');
        } catch (error) {
          // Ignore errors - just don't respond
        }
        return false;
      }
      
      // Thread owner - check if bot was mentioned
      const botMentioned = message.mentions.users.has(message.client.user.id);
      return botMentioned;
    }
    
    // Regular thread - check if parent channel is allowed
    const parentChannelId = message.channel.parentId || channelId;
    const allowedChannelCount = await getAllowedChannelCount(guildId);
    if (allowedChannelCount === 0) {
      return false;
    }
    
    const isAllowed = await isChannelAllowed(guildId, parentChannelId);
    if (!isAllowed) {
      return false;
    }
    
    const botMentioned = message.mentions.users.has(message.client.user.id);
    return botMentioned;
  }

  // Regular channel - check if it's allowed
  const allowedChannelCount = await getAllowedChannelCount(guildId);
  if (allowedChannelCount === 0) {
    return false;
  }

  // Check if the message is in one of the allowed channels
  const isAllowed = await isChannelAllowed(guildId, channelId);
  if (!isAllowed) {
    return false;
  }

  // Check if bot was mentioned
  const botMentioned = message.mentions.users.has(message.client.user.id);
  
  if (!botMentioned) {
    return false;
  }

  return true;
}
