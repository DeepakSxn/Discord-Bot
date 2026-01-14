/**
 * Entry point for the Discord AI bot
 * Loads environment variables and connects to Discord
 */

import dotenv from 'dotenv';
import { connectToDiscord } from './discord.js';

// Load environment variables from .env file
dotenv.config();

// Validate required environment variables
if (!process.env.DISCORD_TOKEN) {
  console.error('❌ ERROR: DISCORD_TOKEN is not set in .env file');
  process.exit(1);
}

if (!process.env.OPENAI_API_KEY) {
  console.error('❌ ERROR: OPENAI_API_KEY is not set in .env file');
  process.exit(1);
}

// Connect to Discord
console.log('🚀 Starting Discord AI bot...');
connectToDiscord();
