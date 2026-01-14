/**
 * Document processing utilities for admin web interface
 * Replicates the bot's document processing pipeline
 */

import crypto from 'crypto'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)

/**
 * Calculate file hash for duplicate detection
 */
export function calculateFileHash(fileBuffer) {
  return crypto.createHash('sha256').update(fileBuffer).digest('hex')
}

/**
 * Extract text from PDF using pdf-parse
 * Uses require() via createRequire to avoid webpack bundling issues
 */
async function extractTextFromPDF(fileBuffer) {
  try {
    // Use require() via createRequire to avoid webpack bundling issues
    // This matches the bot's approach and works better with Node.js native modules
    const pdfParseModule = require('pdf-parse')
    const PDFParse = pdfParseModule.PDFParse || pdfParseModule.default?.PDFParse || pdfParseModule.default || pdfParseModule
    
    // Try class-based API (pdf-parse v2)
    if (PDFParse && typeof PDFParse === 'function' && PDFParse.prototype) {
      const parser = new PDFParse({ data: fileBuffer })
      const result = await parser.getText()
      return result.text || ''
    } else {
      // Function-based API (pdf-parse v1)
      const data = await PDFParse(fileBuffer)
      return data.text || ''
    }
  } catch (error) {
    console.error('❌ Error parsing PDF:', error)
    throw new Error(`Failed to parse PDF: ${error.message}`)
  }
}

/**
 * Extract text from a file based on its extension
 */
export async function extractText(fileBuffer, filename) {
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new Error('File buffer is empty')
  }

  if (!filename) {
    throw new Error('Filename is required')
  }

  const extension = filename.toLowerCase().split('.').pop()
  let text = ''

  switch (extension) {
    case 'pdf':
      text = await extractTextFromPDF(fileBuffer)
      break
    case 'txt':
    case 'md':
    case 'text':
      text = fileBuffer.toString('utf-8')
      break
    default:
      throw new Error(`Unsupported file type: ${extension}. Supported: PDF, TXT, MD`)
  }

  // Clean up the text
  text = text
    .replace(/\r\n/g, '\n') // Normalize line endings
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n') // Remove excessive newlines
    .trim()

  if (text.length === 0) {
    throw new Error('No text could be extracted from the file')
  }

  console.log(`✅ Extracted ${text.length} characters from ${filename}`)
  return text
}

/**
 * Chunk text into smaller pieces with overlap
 */
export function chunkText(text, chunkSize = 900, overlap = 150) {
  if (!text || text.length === 0) {
    return []
  }

  // If text is smaller than chunk size, return as single chunk
  if (text.length <= chunkSize) {
    return [text.trim()]
  }

  const chunks = []
  let startIndex = 0

  while (startIndex < text.length) {
    let endIndex = startIndex + chunkSize

    // If we're not at the end, try to find a good breaking point
    if (endIndex < text.length) {
      // Prefer breaking at paragraph boundaries (double newline)
      const paragraphBreak = text.lastIndexOf('\n\n', endIndex)
      if (paragraphBreak > startIndex + chunkSize * 0.5) {
        endIndex = paragraphBreak + 2
      } else {
        // Try to break at sentence boundaries
        const sentenceEnd = Math.max(
          text.lastIndexOf('. ', endIndex),
          text.lastIndexOf('! ', endIndex),
          text.lastIndexOf('? ', endIndex)
        )
        if (sentenceEnd > startIndex + chunkSize * 0.7) {
          endIndex = sentenceEnd + 2
        } else {
          // Fall back to word boundary
          const wordBreak = text.lastIndexOf(' ', endIndex)
          if (wordBreak > startIndex) {
            endIndex = wordBreak + 1
          }
        }
      }
    }

    // Extract chunk
    const chunk = text.slice(startIndex, endIndex).trim()
    if (chunk.length > 0) {
      chunks.push(chunk)
    }

    // Move start index forward with overlap
    startIndex = endIndex - overlap
    if (startIndex <= 0) {
      startIndex = endIndex
    }
  }

  console.log(`✅ Chunked text into ${chunks.length} chunks`)
  return chunks
}

/**
 * Generate embeddings for text chunks using OpenAI API
 */
export async function generateEmbeddings(chunks) {
  if (!chunks || chunks.length === 0) {
    return []
  }

  const OPENAI_API_KEY = process.env.OPENAI_API_KEY
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set in environment variables')
  }

  const EMBEDDING_MODEL = 'text-embedding-3-small'
  const EMBEDDING_DIMENSIONS = 1536

  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: chunks,
        dimensions: EMBEDDING_DIMENSIONS,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Embedding API error: ${response.status} ${response.statusText} - ${errorText}`)
    }

    const data = await response.json()

    if (!data.data || !Array.isArray(data.data)) {
      throw new Error('Unexpected embedding API response format')
    }

    // Extract embeddings
    const embeddings = data.data
      .sort((a, b) => a.index - b.index)
      .map(item => item.embedding)

    console.log(`✅ Generated ${embeddings.length} embeddings (${EMBEDDING_DIMENSIONS} dimensions each)`)
    return embeddings
  } catch (error) {
    console.error('❌ Error generating embeddings:', error)
    throw error
  }
}
