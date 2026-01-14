/**
 * Permission check helper functions
 */

/**
 * Check if the message author can manage the bot
 * Returns true if:
 * - The message author is the server owner
 * - OR the message author has Administrator permission
 * 
 * This prevents abuse by restricting bot management to trusted users.
 * 
 * @param {import('discord.js').Message} message - The Discord message object
 * @returns {boolean} - True if the user can manage the bot, false otherwise
 */
export function canManageBot(message) {
  // Check if message is in a guild (server)
  if (!message.guild) {
    return false;
  }

  // Get the member object for the message author
  const member = message.member;
  if (!member) {
    return false;
  }

  // Check if user is the server owner
  if (message.guild.ownerId === message.author.id) {
    return true;
  }

  // Check if user has Administrator permission
  if (member.permissions.has('Administrator')) {
    return true;
  }

  return false;
}
