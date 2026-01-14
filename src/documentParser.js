/**
 * Document parser for extracting text from various file formats
 * Supports PDF and text files
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

/**
 * Extract text from a PDF file
 * @param {Buffer} fileBuffer - The PDF file as a buffer
 * @returns {Promise<string>} - Extracted text
 */
async function extractTextFromPDF(fileBuffer) {
  try {
    // pdf-parse v2 uses a class-based API
    const pdfParseModule = require('pdf-parse');
    const PDFParse = pdfParseModule.PDFParse;
    
    if (!PDFParse) {
      throw new Error('PDFParse class not found in pdf-parse module');
    }
    
    // Create instance with buffer data
    const parser = new PDFParse({ data: fileBuffer });
    
    // Get text using getText() method
    const result = await parser.getText();
    
    return result.text || '';
  } catch (error) {
    console.error('❌ Error parsing PDF:', error);
    throw new Error(`Failed to parse PDF: ${error.message}`);
  }
}

/**
 * Extract text from a text file
 * @param {Buffer} fileBuffer - The text file as a buffer
 * @returns {Promise<string>} - Extracted text
 */
async function extractTextFromText(fileBuffer) {
  try {
    return fileBuffer.toString('utf-8');
  } catch (error) {
    console.error('❌ Error parsing text file:', error);
    throw new Error(`Failed to parse text file: ${error.message}`);
  }
}

/**
 * Extract text from a file based on its extension
 * @param {Buffer} fileBuffer - The file as a buffer
 * @param {string} filename - The filename with extension
 * @returns {Promise<string>} - Extracted plain text
 */
export async function extractText(fileBuffer, filename) {
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new Error('File buffer is empty');
  }

  if (!filename) {
    throw new Error('Filename is required');
  }

  const extension = filename.toLowerCase().split('.').pop();
  let text = '';

  switch (extension) {
    case 'pdf':
      text = await extractTextFromPDF(fileBuffer);
      break;
    case 'txt':
    case 'md':
    case 'text':
      text = await extractTextFromText(fileBuffer);
      break;
    default:
      throw new Error(`Unsupported file type: ${extension}. Supported: PDF, TXT, MD`);
  }

  // Clean up the text
  text = text
    .replace(/\r\n/g, '\n') // Normalize line endings
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n') // Remove excessive newlines
    .trim();

  if (text.length === 0) {
    throw new Error('No text could be extracted from the file');
  }

  console.log(`✅ Extracted ${text.length} characters from ${filename}`);
  return text;
}

/**
 * Check if a file type is supported
 * @param {string} filename - The filename with extension
 * @returns {boolean} - True if the file type is supported
 */
export function isSupportedFileType(filename) {
  if (!filename) {
    return false;
  }

  const extension = filename.toLowerCase().split('.').pop();
  const supportedTypes = ['pdf', 'txt', 'md', 'text'];
  return supportedTypes.includes(extension);
}
