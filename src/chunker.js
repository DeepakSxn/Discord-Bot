/**
 * Text chunking module
 * Splits text into overlapping chunks for embedding
 */

const DEFAULT_CHUNK_SIZE = 900; // Characters per chunk
const DEFAULT_OVERLAP = 150; // Characters of overlap between chunks

/**
 * Chunk text into smaller pieces with overlap
 * Tries to preserve paragraph boundaries when possible
 * @param {string} text - The text to chunk
 * @param {number} chunkSize - Maximum characters per chunk (default: 900)
 * @param {number} overlap - Characters of overlap between chunks (default: 150)
 * @returns {string[]} - Array of text chunks
 */
export function chunkText(text, chunkSize = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_OVERLAP) {
  if (!text || text.length === 0) {
    return [];
  }

  // If text is smaller than chunk size, return as single chunk
  if (text.length <= chunkSize) {
    return [text.trim()];
  }

  const chunks = [];
  let startIndex = 0;

  while (startIndex < text.length) {
    let endIndex = startIndex + chunkSize;

    // If we're not at the end, try to find a good breaking point
    if (endIndex < text.length) {
      // Prefer breaking at paragraph boundaries (double newline)
      const paragraphBreak = text.lastIndexOf('\n\n', endIndex);
      if (paragraphBreak > startIndex + chunkSize * 0.5) {
        // Only use paragraph break if it's not too far back
        endIndex = paragraphBreak + 2; // Include the newlines
      } else {
        // Try to break at sentence boundaries (period, exclamation, question mark)
        const sentenceEnd = Math.max(
          text.lastIndexOf('. ', endIndex),
          text.lastIndexOf('! ', endIndex),
          text.lastIndexOf('? ', endIndex)
        );
        if (sentenceEnd > startIndex + chunkSize * 0.7) {
          endIndex = sentenceEnd + 2; // Include the space
        } else {
          // Fall back to word boundary
          const wordBreak = text.lastIndexOf(' ', endIndex);
          if (wordBreak > startIndex) {
            endIndex = wordBreak + 1;
          }
        }
      }
    }

    // Extract chunk
    const chunk = text.slice(startIndex, endIndex).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    // Move start index forward with overlap
    startIndex = endIndex - overlap;
    if (startIndex <= 0) {
      startIndex = endIndex;
    }
  }

  console.log(`✅ Chunked text into ${chunks.length} chunks (avg ${Math.round(text.length / chunks.length)} chars/chunk)`);
  return chunks;
}
