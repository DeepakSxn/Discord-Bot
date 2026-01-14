/**
 * Embeddings generator module
 * Creates vector embeddings for text using OpenAI-compatible API
 */

import fetch from 'node-fetch';

const EMBEDDING_MODEL = 'text-embedding-3-small'; // or 'text-embedding-ada-002'
const EMBEDDING_DIMENSIONS = 1536;

/**
 * Generate embeddings for text chunks
 * @param {string[]} chunks - Array of text chunks to embed
 * @returns {Promise<number[][]>} - Array of embedding vectors (each is 1536 dimensions)
 */
export async function generateEmbeddings(chunks) {
  if (!chunks || chunks.length === 0) {
    return [];
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set in environment variables');
  }

  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: chunks,
        dimensions: EMBEDDING_DIMENSIONS,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Embedding API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();

    if (!data.data || !Array.isArray(data.data)) {
      throw new Error('Unexpected embedding API response format');
    }

    // Extract embeddings
    const embeddings = data.data
      .sort((a, b) => a.index - b.index) // Ensure correct order
      .map(item => item.embedding);

    console.log(`✅ Generated ${embeddings.length} embeddings (${EMBEDDING_DIMENSIONS} dimensions each)`);
    return embeddings;
  } catch (error) {
    console.error('❌ Error generating embeddings:', error);
    throw error;
  }
}

/**
 * Generate a single embedding for a query
 * @param {string} text - The text to embed
 * @returns {Promise<number[]>} - Embedding vector (1536 dimensions)
 */
export async function generateEmbedding(text) {
  const embeddings = await generateEmbeddings([text]);
  return embeddings[0] || null;
}
