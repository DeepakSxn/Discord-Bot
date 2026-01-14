/**
 * Discord client setup and message handling
 */

import { Client, GatewayIntentBits } from 'discord.js';
import fetch from 'node-fetch';
import { shouldRespond } from './rules.js';
import { getAIResponse } from './ai.js';
import { config } from './config.js';
import { addAllowedChannel, removeAllowedChannel, getAllowedChannels, isChannelAllowed, getAllStoredData } from './channelStore.js';
import { canManageBot } from './permissions.js';
import { getThreadId, addMessage, getRecentMessages } from './messageStore.js';
import { getThreadSummary, incrementMessageCount } from './threadSummary.js';
import { summarizeThreadIfNeeded } from './summarizer.js';
import { getThreadContext, registerPrivateThread } from './threadContext.js';
import { storeDocument, retrieveSimilarChunks } from './knowledgeStore.js';
import { generateEmbedding } from './embeddings.js';
import { isSupportedFileType } from './documentParser.js';
import { getAgentConfig } from './agentConfigStore.js';

let client;

/**
 * Connect to Discord and set up event listeners
 */
export function connectToDiscord() {
  client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  // Bot ready event
  client.once('ready', () => {
    console.log('✅ Bot is ready!');
    console.log(`📱 Logged in as: ${client.user.tag}`);
  });

  // Message create event
  client.on('messageCreate', async (message) => {
    // Ignore bot messages
    if (message.author.bot) {
      return;
    }

    // Check if bot is mentioned and message contains command
    const botMentioned = message.mentions.users.has(message.client.user.id);
    if (botMentioned) {
      // Remove bot mention from content for cleaner command detection
      let content = message.content;
      // Remove all bot mentions (both <@id> and <@!id> formats)
      content = content.replace(new RegExp(`<@!?${message.client.user.id}>`, 'g'), '');
      content = content.toLowerCase().trim();
      
      console.log(`🔍 [MESSAGE] Bot mentioned by ${message.author.username} in #${message.channel.name}`);
      console.log(`🔍 [MESSAGE] Guild: ${message.guild?.id || 'DM'}, Channel: ${message.channel.id}`);
      console.log(`🔍 [MESSAGE] Original: "${message.content}"`);
      console.log(`🔍 [MESSAGE] Cleaned: "${content}"`);
      
      // Handle use-channel command (add channel)
      // More flexible command detection - check for variations
      const useChannelPattern = /use[-_\s]?channel/i;
      if (useChannelPattern.test(content)) {
        try {
          // Check if user has permission to manage the bot
          if (!canManageBot(message)) {
            await message.reply('❌ You do not have permission to use this command. Only server owners and administrators can manage allowed channels.');
            return;
          }

          // Check if message is in a guild
          if (!message.guild) {
            await message.reply('❌ This command can only be used in a server.');
            return;
          }

          const guildId = message.guild.id;
          const channelId = message.channel.id;

          // Debug logging
          console.log(`🔍 [use-channel] Command detected. Guild: ${guildId}, Channel: ${channelId}`);
          const currentChannels = await getAllowedChannels(guildId);
          console.log(`🔍 [use-channel] Current allowed channels BEFORE: ${JSON.stringify(currentChannels)} (count: ${currentChannels.length})`);

          // Check if channel is already allowed
          const alreadyAllowed = await isChannelAllowed(guildId, channelId);
          console.log(`🔍 [use-channel] Is channel already allowed? ${alreadyAllowed}`);
          
          if (alreadyAllowed) {
            const channelCount = (await getAllowedChannels(guildId)).length;
            await message.reply(`ℹ️  This channel (#${message.channel.name}) is already set as an allowed channel for this server. (${channelCount} channel${channelCount > 1 ? 's' : ''} total)`);
            return;
          }

          // Add the current channel as allowed channel for this guild
          console.log(`🔍 [use-channel] Attempting to add channel ${channelId}...`);
          const wasAdded = await addAllowedChannel(guildId, channelId);
          console.log(`🔍 [use-channel] addAllowedChannel returned: ${wasAdded}`);
          
          if (!wasAdded) {
            const channelCount = (await getAllowedChannels(guildId)).length;
            await message.reply(`ℹ️  This channel (#${message.channel.name}) is already set as an allowed channel for this server. (${channelCount} channel${channelCount > 1 ? 's' : ''} total)`);
            return;
          }

          const channelCount = (await getAllowedChannels(guildId)).length;
          const updatedChannels = await getAllowedChannels(guildId);
          console.log(`🔍 [use-channel] After adding - Allowed channels: ${JSON.stringify(updatedChannels)} (count: ${channelCount})`);
          
          await message.reply(`✅ This channel (#${message.channel.name}) is now set as an allowed channel for this server. (${channelCount} channel${channelCount > 1 ? 's' : ''} total)`);
          console.log(`🔧 [use-channel] SUCCESS: Channel ${channelId} added as allowed for guild ${guildId} by ${message.author.username}`);
        } catch (error) {
          console.error('❌ Error handling use-channel command:', error);
          console.error('❌ Error stack:', error.stack);
          try {
            await message.reply('❌ Sorry, I encountered an error processing the command. Please try again.');
          } catch (replyError) {
            console.error('❌ Error sending error message:', replyError);
          }
        }
        // Do NOT call AI for this command
        return;
      }

      // Handle remove-channel command
      const removeChannelPattern = /remove[-_\s]?channel|unuse[-_\s]?channel/i;
      if (removeChannelPattern.test(content)) {
        try {
          // Check if user has permission to manage the bot
          if (!canManageBot(message)) {
            await message.reply('❌ You do not have permission to use this command. Only server owners and administrators can manage allowed channels.');
            return;
          }

          // Check if message is in a guild
          if (!message.guild) {
            await message.reply('❌ This command can only be used in a server.');
            return;
          }

          // Check if channel is currently allowed
          if (!(await isChannelAllowed(message.guild.id, message.channel.id))) {
            await message.reply(`ℹ️  This channel (#${message.channel.name}) is not currently set as an allowed channel.`);
            return;
          }

          // Remove the current channel from allowed channels
          await removeAllowedChannel(message.guild.id, message.channel.id);
          const channelCount = (await getAllowedChannels(message.guild.id)).length;
          if (channelCount > 0) {
            await message.reply(`✅ This channel (#${message.channel.name}) has been removed from allowed channels. (${channelCount} channel${channelCount > 1 ? 's' : ''} remaining)`);
          } else {
            await message.reply(`✅ This channel (#${message.channel.name}) has been removed from allowed channels. No channels are currently allowed.`);
          }
          console.log(`🔧 Channel ${message.channel.id} removed from allowed for guild ${message.guild.id} by ${message.author.username}`);
        } catch (error) {
          console.error('❌ Error handling remove-channel command:', error);
          try {
            await message.reply('❌ Sorry, I encountered an error processing the command. Please try again.');
          } catch (replyError) {
            console.error('❌ Error sending error message:', replyError);
          }
        }
        // Do NOT call AI for this command
        return;
      }

      // Handle debug command (for troubleshooting)
      if (/debug/i.test(content) && canManageBot(message)) {
        try {
          if (!message.guild) {
            await message.reply('❌ This command can only be used in a server.');
            return;
          }

          const guildId = message.guild.id;
          const channelId = message.channel.id;
          
          console.log(`🔍 [DEBUG] Fetching debug info for guild ${guildId}, channel ${channelId}`);
          
          const allowedChannels = await getAllowedChannels(guildId);
          console.log(`🔍 [DEBUG] Allowed channels retrieved: ${JSON.stringify(allowedChannels)}`);
          
          const isAllowed = await isChannelAllowed(guildId, channelId);
          console.log(`🔍 [DEBUG] Is channel allowed: ${isAllowed}`);
          
          const allStored = await getAllStoredData();
          console.log(`🔍 [DEBUG] All stored data: ${JSON.stringify(allStored, null, 2)}`);
          
          // Check Supabase connection
          const { supabase } = await import('./supabase.js');
          const supabaseStatus = supabase ? '✅ Connected' : '❌ Not connected';
          
          const debugInfo = `🔍 Debug Info:
Guild ID: ${guildId}
Current Channel ID: ${channelId}
Is Current Channel Allowed: ${isAllowed}
Allowed Channels Count: ${allowedChannels.length}
Allowed Channel IDs: ${allowedChannels.length > 0 ? allowedChannels.join(', ') : 'None'}
Supabase Status: ${supabaseStatus}
All Stored Data: ${JSON.stringify(allStored, null, 2)}`;

          // Split into multiple messages if too long
          if (debugInfo.length > 2000) {
            await message.reply(`\`\`\`${debugInfo.slice(0, 1950)}...\`\`\``);
            await message.reply(`\`\`\`...${debugInfo.slice(1950)}\`\`\``);
          } else {
            await message.reply(`\`\`\`${debugInfo}\`\`\``);
          }
          
          console.log(debugInfo);
        } catch (error) {
          console.error('❌ Error handling debug command:', error);
          console.error('❌ Error stack:', error.stack);
          try {
            await message.reply(`❌ Debug command error: ${error.message}\n\`\`\`${error.stack}\`\`\``);
          } catch (replyError) {
            console.error('❌ Error sending error message:', replyError);
          }
        }
        return;
      }

      // Handle private command (create private thread)
      const privatePattern = /^private$/i;
      if (privatePattern.test(content)) {
        try {
          // Check if message is in a guild
          if (!message.guild) {
            await message.reply('❌ This command can only be used in a server.');
            return;
          }

          // Check if already in a thread
          if (message.channel.isThread()) {
            await message.reply('ℹ️  You are already in a thread. Use this command in a regular channel to create a new private chat.');
            return;
          }

          // Check if channel is allowed
          const guildId = message.guild.id;
          const channelId = message.channel.id;
          const isAllowed = await isChannelAllowed(guildId, channelId);
          
          if (!isAllowed) {
            await message.reply('❌ This channel is not set as an allowed channel. Ask an admin to add it first.');
            return;
          }

          // Create a private thread
          const threadName = `🤖 private-chat-${message.author.username}`;
          
          try {
            const thread = await message.channel.threads.create({
              name: threadName,
              autoArchiveDuration: 60, // Archive after 1 hour of inactivity
              reason: `Private chat for ${message.author.username}`
            });

            // Register thread ownership
            await registerPrivateThread(thread.id, message.author.id, guildId);

            // Send confirmation in the thread
            await thread.send(`🔒 This is your private chat, ${message.author}. Only your messages affect memory here. You can now talk to me directly in this thread!`);

            console.log(`✅ Created private thread ${thread.id} for user ${message.author.id}`);
          } catch (threadError) {
            console.error('❌ Error creating thread:', threadError);
            await message.reply('❌ Sorry, I couldn\'t create a private thread. Make sure I have permission to create threads.');
          }
        } catch (error) {
          console.error('❌ Error handling private command:', error);
          try {
            await message.reply('❌ Sorry, I encountered an error processing the command. Please try again.');
          } catch (replyError) {
            console.error('❌ Error sending error message:', replyError);
          }
        }
        return;
      }

      // Handle list-channels command
      const listChannelsPattern = /list[-_\s]?channels?|channels/i;
      if (listChannelsPattern.test(content)) {
        try {
          // Check if message is in a guild
          if (!message.guild) {
            await message.reply('❌ This command can only be used in a server.');
            return;
          }

          const allowedChannels = await getAllowedChannels(message.guild.id);
          
          if (allowedChannels.length === 0) {
            await message.reply('ℹ️  No channels are currently set as allowed. Use `@bot use-channel` to add a channel.');
            return;
          }

          // Try to get channel names
          const channelInfo = [];
          for (const channelId of allowedChannels) {
            try {
              const channel = await message.guild.channels.fetch(channelId);
              channelInfo.push(`#${channel.name}`);
            } catch (error) {
              channelInfo.push(`<#${channelId}>`);
            }
          }

          await message.reply(`📋 Allowed channels for this server:\n${channelInfo.join('\n')}\n\n(${allowedChannels.length} channel${allowedChannels.length > 1 ? 's' : ''} total)`);
        } catch (error) {
          console.error('❌ Error handling list-channels command:', error);
          try {
            await message.reply('❌ Sorry, I encountered an error processing the command. Please try again.');
          } catch (replyError) {
            console.error('❌ Error sending error message:', replyError);
          }
        }
        // Do NOT call AI for this command
        return;
      }
    }

    // Check for file attachments (document upload)
    if (message.attachments.size > 0) {
      const attachment = message.attachments.first();
      const filename = attachment.name;
      
      if (isSupportedFileType(filename)) {
        try {
          // Check if message is in allowed channel or private thread
          if (!message.guild) {
            await message.reply('❌ File uploads are only supported in servers.');
            return;
          }

          // Get thread context for scope
          const threadContext = await getThreadContext(message);
          const { scopeType, scopeId } = threadContext;

          // Check permissions for private threads
          if (scopeType === 'private') {
            const { isPrivateThreadOwner } = await import('./threadContext.js');
            const isOwner = await isPrivateThreadOwner(message.channel.id, message.author.id);
            if (!isOwner) {
              await message.reply('🔒 Only the thread creator can upload documents to private threads.');
              return;
            }
          } else {
            // For shared scope, check if channel is allowed
            // If in a thread, check the parent channel; otherwise check the current channel
            const guildId = message.guild.id;
            const channelId = message.channel.isThread() 
              ? (message.channel.parentId || message.channel.id)
              : message.channel.id;
            const { isChannelAllowed } = await import('./channelStore.js');
            const isAllowed = await isChannelAllowed(guildId, channelId);
            if (!isAllowed) {
              await message.reply('❌ This channel is not set as an allowed channel. Ask an admin to add it first.');
              return;
            }
          }

          // Download file
          console.log(`📥 Downloading file: ${filename}`);
          const response = await fetch(attachment.url);
          const fileBuffer = Buffer.from(await response.arrayBuffer());

          // Store document
          await message.reply('📄 Processing document... This may take a moment.');
          const result = await storeDocument(fileBuffer, filename, scopeType, scopeId);

          if (result.isDuplicate) {
            await message.reply(`✅ Document already indexed: **${filename}** (${result.chunksCount} chunks)`);
          } else {
            await message.reply(`✅ Document received and indexed: **${filename}** (${result.chunksCount} chunks)`);
          }
        } catch (error) {
          console.error('❌ Error processing document:', error);
          await message.reply(`❌ Error processing document: ${error.message}`);
        }
        return; // Don't process as regular message
      }
    }

    // Check if we should respond to this message
    if (!(await shouldRespond(message))) {
      return;
    }

    try {
      // NEW FLOW: Thread-based memory with scope isolation
      
      // Step 1: Get thread context (determines scope: shared or private)
      const threadContext = await getThreadContext(message);
      const { scopeType, scopeId, threadId } = threadContext;
      console.log(`🧵 Thread context: ${scopeType} scope (${scopeId}), thread ID: ${threadId}`);

      // Extract channel/thread names for display in admin UI
      let channelName = null;
      let threadName = null;
      const guildId = message.guild ? String(message.guild.id) : null;
      
      try {
        if (message.channel.isThread()) {
          threadName = message.channel.name;
          // For threads, channel_name is the parent channel name
          if (message.channel.parent) {
            channelName = message.channel.parent.name;
          } else {
            // Try to fetch parent channel if not cached
            const parentChannel = await message.guild.channels.fetch(message.channel.parentId);
            if (parentChannel) {
              channelName = parentChannel.name;
            }
          }
        } else {
          // Regular channel (not a thread)
          channelName = message.channel.name;
        }
      } catch (error) {
        console.warn('⚠️  Could not fetch channel/thread names:', error);
        // Continue without names - not critical
      }

      // Step 2: Get user message content (remove bot mention)
      let userMessage = message.content.trim();
      userMessage = userMessage.replace(new RegExp(`<@!?${message.client.user.id}>`, 'g'), '').trim();
      
      // Validate message content
      if (!userMessage || userMessage.length === 0) {
        console.warn('⚠️  Message content is empty after removing mention');
        return;
      }

      // Step 3: Get agent configuration
      // For now we use a single global agent config (no per-guild variation)
      const agentConfig = await getAgentConfig('global');
      console.log(`🤖 Agent config: ${agentConfig.name}, RAG enabled: ${agentConfig.ragEnabled}`);

      // Step 4: Get context for AI BEFORE storing current message
      // This ensures the current message is not included in recent messages context
      // - Thread summary (long-term memory) - scoped
      const threadSummary = await getThreadSummary(scopeType, scopeId);
      console.log(`📚 Thread summary: ${threadSummary.length} characters`);

      // - Recent messages (last 10 messages for short-term precision) - scoped
      // Get BEFORE storing current message so it's not included in context
      const recentMessages = await getRecentMessages(scopeType, scopeId, 10);
      console.log(`💬 Recent messages: ${recentMessages.length} messages`);

      // Step 5: Store user message with scope (after getting context)
      await addMessage(threadId, scopeType, scopeId, 'user', userMessage);

      // - Knowledge context (RAG) - retrieve relevant chunks (only if RAG is enabled)
      let knowledgeChunks = [];
      if (agentConfig.ragEnabled) {
        try {
          const queryEmbedding = await generateEmbedding(userMessage);
          if (queryEmbedding) {
            console.log(`🔍 Searching for knowledge chunks with query: "${userMessage.substring(0, 50)}..."`);
            knowledgeChunks = await retrieveSimilarChunks(queryEmbedding, scopeType, scopeId, 5);
            console.log(`📖 Retrieved ${knowledgeChunks.length} relevant knowledge chunks`);
            if (knowledgeChunks.length > 0) {
              console.log(`   Top chunk preview: "${knowledgeChunks[0].content.substring(0, 100)}..."`);
            }
          } else {
            console.warn('⚠️  Failed to generate query embedding');
          }
        } catch (error) {
          console.warn('⚠️  Error retrieving knowledge chunks:', error);
          // Continue without knowledge context if retrieval fails
        }
      } else {
        console.log('ℹ️  RAG disabled for this agent, skipping knowledge retrieval');
      }

      // Step 6: Call AI with layered context (including knowledge)
      const botReply = await getAIResponse({
        systemInstructions: agentConfig.systemPrompt,
        threadSummary,
        recentMessages,
        userMessage,
        knowledgeChunks,
      });

      if (!botReply || botReply.trim().length === 0) {
        console.warn('⚠️  AI returned empty response');
        try {
          await message.reply('Sorry, I couldn\'t generate a response. Please try again.');
        } catch (replyError) {
          console.error('❌ Error sending empty response message:', replyError);
        }
        return;
      }

      // Step 7: Send reply to Discord
      await message.reply(botReply);
      console.log(`💬 Responded to ${message.author.username} in #${message.channel.name}`);

      // Step 8: Store bot reply with scope
      await addMessage(threadId, scopeType, scopeId, 'assistant', botReply);

      // Step 9: Increment message count (scoped) - pass names for admin UI
      // Note: This increments after each exchange (user message + bot reply = 1 increment)
      const messageCount = await incrementMessageCount(scopeType, scopeId, threadId, channelName, threadName, guildId);
      console.log(`📊 Message count for ${scopeType} scope ${scopeId}: ${messageCount}`);

      // Step 10: Check if summarization is needed (every 10 exchanges = 20 messages) - scoped
      await summarizeThreadIfNeeded(scopeType, scopeId, threadId, channelName, threadName, guildId);

    } catch (error) {
      console.error('❌ Error handling message:', error);
      console.error('❌ Error stack:', error.stack);
      // Send error message to the user
      try {
        await message.reply('❌ Sorry, I encountered an error processing your message. Please try again later.');
      } catch (replyError) {
        console.error('❌ Error sending error message:', replyError);
      }
    }
  });

  // Error handling
  client.on('error', (error) => {
    console.error('❌ Discord client error:', error);
  });

  // Login to Discord
  client.login(process.env.DISCORD_TOKEN).catch((error) => {
    console.error('❌ Failed to login to Discord:', error);
    process.exit(1);
  });
}
