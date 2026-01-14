/**
 * Knowledge store module
 * Handles document storage, chunking, embedding, and retrieval
 * Respects scope_type and scope_id for isolation
 */

import { supabase } from './supabase.js';
import { extractText, isSupportedFileType } from './documentParser.js';
import { chunkText } from './chunker.js';
import { generateEmbeddings, generateEmbedding } from './embeddings.js';
import crypto from 'crypto';

/**
 * Calculate file hash for duplicate detection
 * @param {Buffer} fileBuffer - The file buffer
 * @returns {string} - SHA256 hash
 */
function calculateFileHash(fileBuffer) {
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/**
 * Store a document in Supabase Storage and database
 * @param {Buffer} fileBuffer - The file buffer
 * @param {string} filename - The filename
 * @param {string} scopeType - 'shared' or 'private'
 * @param {string} scopeId - Channel ID or User ID
 * @returns {Promise<{documentId: string, chunksCount: number}>} - Document ID and number of chunks
 */
export async function storeDocument(fileBuffer, filename, scopeType, scopeId) {
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }

  if (!isSupportedFileType(filename)) {
    throw new Error(`Unsupported file type: ${filename}`);
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const fileHash = calculateFileHash(fileBuffer);

  try {
    // Check if document already exists (by hash)
    const { data: existing } = await supabase
      .from('documents')
      .select('id')
      .eq('file_hash', fileHash)
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)
      .maybeSingle();

    if (existing) {
      console.log(`ℹ️  Document already exists (hash match): ${existing.id}`);
      // Return existing document ID and chunk count
      const { count, error: countError } = await supabase
        .from('document_chunks')
        .select('*', { count: 'exact', head: true })
        .eq('document_id', existing.id);

      if (countError) {
        console.warn('⚠️  Error counting existing document chunks:', countError);
      }
      
      return {
        documentId: existing.id,
        chunksCount: count || 0,
        isDuplicate: true
      };
    }

    // Extract text from file
    console.log(`📄 Extracting text from ${filename}...`);
    const text = await extractText(fileBuffer, filename);

    // Chunk the text
    console.log(`✂️  Chunking text...`);
    const chunks = chunkText(text);

    if (chunks.length === 0) {
      throw new Error('No chunks created from document');
    }

    // Generate embeddings
    console.log(`🧮 Generating embeddings for ${chunks.length} chunks...`);
    const embeddings = await generateEmbeddings(chunks);

    if (embeddings.length !== chunks.length) {
      throw new Error(`Embedding count mismatch: ${chunks.length} chunks but ${embeddings.length} embeddings`);
    }

    // Upload file to Supabase Storage
    const storagePath = `${normalizedScopeType}/${normalizedScopeId}/${Date.now()}_${filename}`;
    const { error: uploadError } = await supabase.storage
      .from('knowledge')
      .upload(storagePath, fileBuffer, {
        contentType: filename.endsWith('.pdf') ? 'application/pdf' : 'text/plain',
        upsert: false
      });

    if (uploadError) {
      if (uploadError.message && uploadError.message.includes('Bucket not found')) {
        console.error('❌ Storage bucket "knowledge" not found!');
        console.error('📝 Please create the bucket in Supabase Dashboard:');
        console.error('   1. Go to Supabase Dashboard → Storage');
        console.error('   2. Click "New bucket"');
        console.error('   3. Name it: knowledge');
        console.error('   4. Set it to Private');
        console.error('   5. Click "Create bucket"');
        console.warn('⚠️  Continuing without storage upload (document will still be indexed)...');
      } else {
        console.warn('⚠️  Error uploading to storage (continuing anyway):', uploadError);
      }
    }

    // Store document metadata
    const { data: document, error: docError } = await supabase
      .from('documents')
      .insert({
        scope_type: normalizedScopeType,
        scope_id: normalizedScopeId,
        filename: filename,
        storage_path: storagePath,
        file_hash: fileHash
      })
      .select()
      .single();

    if (docError) {
      throw docError;
    }

    // Store chunks with embeddings
    // Supabase vector type expects arrays, which will be converted automatically
    const chunksToInsert = chunks.map((content, index) => {
      const embedding = embeddings[index];
      // Verify embedding format before storing
      if (!Array.isArray(embedding) || embedding.length !== 1536) {
        throw new Error(`Invalid embedding at index ${index}: expected array of 1536 numbers, got ${typeof embedding} with length ${embedding?.length || 'N/A'}`);
      }
      return {
        document_id: document.id,
        content: content,
        embedding: embedding, // Array of 1536 numbers - Supabase will convert to vector type
        chunk_index: index
      };
    });

    console.log(`💾 Storing ${chunksToInsert.length} chunks with embeddings...`);
    if (chunksToInsert.length > 0) {
      console.log(`   Sample embedding check: ${chunksToInsert[0].embedding.length} dimensions, first 3 values: ${chunksToInsert[0].embedding.slice(0, 3).join(', ')}`);
    }
    const { error: chunksError } = await supabase
      .from('document_chunks')
      .insert(chunksToInsert);

    if (chunksError) {
      // Clean up document if chunks insertion fails
      await supabase.from('documents').delete().eq('id', document.id);
      throw chunksError;
    }

    console.log(`✅ Stored document ${document.id} with ${chunks.length} chunks`);
    return {
      documentId: document.id,
      chunksCount: chunks.length,
      isDuplicate: false
    };
  } catch (error) {
    console.error('❌ Error storing document:', error);
    throw error;
  }
}

/**
 * Retrieve similar chunks by cosine similarity
 * @param {number[]} queryEmbedding - The query embedding vector
 * @param {string} scopeType - 'shared' or 'private'
 * @param {string} scopeId - Channel ID or User ID
 * @param {number} limit - Maximum number of chunks to return (default: 5)
 * @returns {Promise<Array<{content: string, document_id: string, chunk_index: number}>>} - Similar chunks
 */
export async function retrieveSimilarChunks(queryEmbedding, scopeType, scopeId, limit = 5) {
  if (!supabase) {
    console.warn('⚠️  Supabase not initialized - returning empty chunks');
    return [];
  }

  if (!queryEmbedding || queryEmbedding.length !== 1536) {
    throw new Error('Invalid embedding: must be 1536 dimensions');
  }

  const normalizedScopeType = String(scopeType);
  const normalizedScopeId = String(scopeId);
  const chunkLimit = Math.max(1, Math.min(limit, 20)); // Clamp between 1 and 20

  try {
    // Get document IDs for this scope + global documents
    // Global documents (uploaded via web UI) are accessible to all agents
    const { data: documents, error: docsError } = await supabase
      .from('documents')
      .select('id, scope_type, scope_id')
      .or(`and(scope_type.eq.${normalizedScopeType},scope_id.eq.${normalizedScopeId}),and(scope_type.eq.global,scope_id.eq.global)`);

    if (docsError) {
      console.error('❌ Error fetching documents:', docsError);
      return [];
    }

    if (!documents || documents.length === 0) {
      console.log(`ℹ️  No documents found for scope: ${normalizedScopeType}/${normalizedScopeId} (including global)`);
      return [];
    }

    const scopeDocs = documents.filter(d => d.scope_type === normalizedScopeType && d.scope_id === normalizedScopeId);
    const globalDocs = documents.filter(d => d.scope_type === 'global' && d.scope_id === 'global');
    
    console.log(`🔍 Found ${scopeDocs.length} scope-specific document(s) and ${globalDocs.length} global document(s) for scope: ${normalizedScopeType}/${normalizedScopeId}`);
    const documentIds = documents.map(d => d.id);

    // Use vector similarity search
    // Note: This requires pgvector extension and proper index
    let chunks = [];
    let useFallback = false;
    
    try {
      console.log(`🔍 Attempting RPC call with ${documentIds.length} document IDs, threshold: 0.3`);
      const result = await supabase.rpc('match_document_chunks', {
        query_embedding: queryEmbedding,
        match_threshold: 0.3, // Lowered threshold for better recall
        match_count: chunkLimit,
        document_ids: documentIds.length > 0 ? documentIds : null
      });

      if (result.error) {
        console.warn('⚠️  RPC function error, using fallback query:', result.error);
        console.warn('   Error details:', JSON.stringify(result.error, null, 2));
        useFallback = true;
      } else {
        chunks = result.data || [];
        console.log(`🔍 RPC returned ${chunks.length} chunks`);
        if (chunks.length > 0) {
          console.log(`   Top similarity: ${chunks[0].similarity?.toFixed(3)}`);
        }
      }
    } catch (rpcError) {
      console.warn('⚠️  RPC function not available, using fallback query:', rpcError);
      console.warn('   RPC error details:', rpcError.message);
      useFallback = true;
    }

    // Fallback to manual similarity search if RPC fails
    if (useFallback || chunks.length === 0) {
      console.log(`🔄 Using fallback similarity search (RPC failed or returned 0 chunks)`);
      // Simple fallback: get all chunks and filter by document IDs
      const { data: allChunks, error: chunksError } = await supabase
        .from('document_chunks')
        .select('id, content, document_id, chunk_index, embedding')
        .in('document_id', documentIds)
        .limit(chunkLimit * 10); // Get more for manual filtering

      if (chunksError) {
        console.error('❌ Error fetching chunks for fallback:', chunksError);
        return [];
      }

      if (!allChunks || allChunks.length === 0) {
        console.log(`ℹ️  No chunks found in database for document IDs: ${documentIds.join(', ')}`);
        return [];
      }

      console.log(`🔍 Found ${allChunks.length} chunks in database, calculating similarity...`);

      // Debug: Check embedding format
      if (allChunks.length > 0) {
        const sampleEmbedding = allChunks[0].embedding;
        console.log(`🔍 Sample embedding type: ${typeof sampleEmbedding}, isArray: ${Array.isArray(sampleEmbedding)}`);
        if (sampleEmbedding) {
          console.log(`🔍 Sample embedding length: ${Array.isArray(sampleEmbedding) ? sampleEmbedding.length : 'N/A'}`);
        }
      }

      // Simple cosine similarity calculation (fallback)
      // Handle both array format and Supabase vector format
      let validChunks = 0;
      let invalidChunks = 0;
      const chunksWithSimilarity = allChunks
        .map(chunk => {
          // Convert embedding to array if needed (Supabase might return it as a string or object)
          let embeddingArray = chunk.embedding;
          
          // Handle different Supabase vector formats
          if (embeddingArray === null || embeddingArray === undefined) {
            invalidChunks++;
            return null;
          }
          
          // If it's already an array, use it
          if (Array.isArray(embeddingArray)) {
            if (embeddingArray.length !== 1536) {
              invalidChunks++;
              return null;
            }
            const similarity = cosineSimilarity(queryEmbedding, embeddingArray);
            if (isNaN(similarity) || !isFinite(similarity)) {
              invalidChunks++;
              return null;
            }
            return { ...chunk, similarity, embedding: embeddingArray };
          }
          
          // If it's a string, try to parse it
          if (typeof embeddingArray === 'string') {
            try {
              embeddingArray = JSON.parse(embeddingArray);
              if (!Array.isArray(embeddingArray) || embeddingArray.length !== 1536) {
                invalidChunks++;
                return null;
              }
              const similarity = cosineSimilarity(queryEmbedding, embeddingArray);
              if (isNaN(similarity) || !isFinite(similarity)) {
                invalidChunks++;
                return null;
              }
              return { ...chunk, similarity, embedding: embeddingArray };
            } catch (e) {
              invalidChunks++;
              return null;
            }
          }
          
          // If it's an object (Supabase vector type), try to extract array
          if (typeof embeddingArray === 'object' && embeddingArray !== null) {
            // Supabase might return vector as object with properties
            // Try to get the array from common properties
            const arrayValue = embeddingArray.data || embeddingArray.values || embeddingArray;
            if (Array.isArray(arrayValue) && arrayValue.length === 1536) {
              const similarity = cosineSimilarity(queryEmbedding, arrayValue);
              if (isNaN(similarity) || !isFinite(similarity)) {
                invalidChunks++;
                return null;
              }
              return { ...chunk, similarity, embedding: arrayValue };
            }
          }
          
          invalidChunks++;
          return null;
        })
        .filter(chunk => {
          if (chunk === null) return false;
          validChunks++;
          return chunk.similarity >= 0.3; // Lower threshold even more for debugging
        })
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, chunkLimit);

      // Store similarity scores for logging before removing them
      const similarityScores = chunksWithSimilarity.map(c => c.similarity?.toFixed(3) || 'N/A');
      
      // Remove embedding from result but keep similarity for now (can be removed later if needed)
      const finalChunks = chunksWithSimilarity.map(({ embedding, ...rest }) => rest);

      console.log(`📊 Similarity calculation: ${validChunks} valid chunks, ${invalidChunks} invalid chunks`);
      console.log(`✅ Fallback found ${finalChunks.length} similar chunks (threshold: 0.3)`);
      
      if (finalChunks.length > 0) {
        console.log(`   Top similarity scores: ${similarityScores.join(', ')}`);
      } else {
        console.log(`   ⚠️  No chunks passed similarity threshold of 0.3`);
        console.log(`   💡 Try lowering the threshold or check if embeddings are stored correctly`);
      }
      
      return finalChunks;
    }

    return chunks || [];
  } catch (error) {
    console.error('❌ Error retrieving similar chunks:', error);
    return [];
  }
}

/**
 * Calculate cosine similarity between two vectors
 * @param {number[]} vecA - First vector
 * @param {number[]} vecB - Second vector
 * @returns {number} - Similarity score between -1 and 1
 */
function cosineSimilarity(vecA, vecB) {
  if (vecA.length !== vecB.length) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dotProduct / denominator;
}

/**
 * Get document count for a scope
 * @param {string} scopeType - 'shared' or 'private'
 * @param {string} scopeId - Channel ID or User ID
 * @returns {Promise<number>} - Number of documents
 */
export async function getDocumentCount(scopeType, scopeId) {
  if (!supabase) {
    return 0;
  }

  try {
    const { count, error } = await supabase
      .from('documents')
      .select('*', { count: 'exact', head: true })
      .eq('scope_type', String(scopeType))
      .eq('scope_id', String(scopeId));

    if (error) {
      console.error('❌ Error getting document count:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('❌ Error getting document count:', error);
    return 0;
  }
}

/**
 * Debug function to check what's in the database
 * @param {string} scopeType - 'shared' or 'private'
 * @param {string} scopeId - Channel ID or User ID
 */
export async function debugKnowledgeStore(scopeType, scopeId) {
  if (!supabase) {
    console.log('❌ Supabase not initialized');
    return;
  }

  try {
    const { data: documents, error: docsError } = await supabase
      .from('documents')
      .select('id, filename, scope_type, scope_id, created_at')
      .eq('scope_type', String(scopeType))
      .eq('scope_id', String(scopeId));

    if (docsError) {
      console.error('❌ Error fetching documents:', docsError);
      return;
    }

    console.log(`📊 Debug: Found ${documents?.length || 0} documents for ${scopeType}/${scopeId}`);
    
    if (documents && documents.length > 0) {
      for (const doc of documents) {
        const { count, error: chunksError } = await supabase
          .from('document_chunks')
          .select('*', { count: 'exact', head: true })
          .eq('document_id', doc.id);

        console.log(`  - ${doc.filename}: ${count || 0} chunks`);
      }
    }
  } catch (error) {
    console.error('❌ Error in debug function:', error);
  }
}
