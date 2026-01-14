/**
 * Supabase client configuration for backend use
 * 
 * ⚠️ Uses Service Role Key - NEVER expose this to frontend code
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ ERROR: SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in .env file');
  // Don't exit - allow graceful degradation if Supabase is optional
}

// Create Supabase client with service role key (bypasses RLS)
export const supabase = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

// Test connection on startup
if (supabase) {
  console.log('✅ Supabase client initialized');
} else {
  console.warn('⚠️  Supabase client not initialized - check your .env file');
}
