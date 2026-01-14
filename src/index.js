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


import http from "http";

const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Discord bot is running");
}).listen(PORT, () => {
  console.log(`Health server listening on port ${PORT}`);
});
