/**
 * Configuration file for the Discord AI bot
 * Later this will be replaced with Supabase
 */

export const config = {
  // Channel allow-list - only respond in these channels
  allowedChannels: process.env.ALLOWED_CHANNELS 
    ? process.env.ALLOWED_CHANNELS.split(',').map(id => id.trim())
    : [],
  
  // System instructions for the AI
  systemInstructions: process.env.SYSTEM_INSTRUCTIONS 
    || "You are a helpful Discord bot assistant. Be friendly, concise, and helpful.",
  
  // OpenAI-compatible API settings
  aiApiUrl: process.env.AI_API_URL || "https://api.openai.com/v1/chat/completions",
  aiModel: process.env.AI_MODEL || "gpt-3.5-turbo",
  
  // Memory settings
  maxSummaryLength: 500, // Maximum length of summary in characters
};
