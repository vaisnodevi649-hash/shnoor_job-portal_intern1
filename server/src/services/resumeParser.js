const fs = require('fs/promises');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const mammoth = require('mammoth');

async function extractText(filePath, mimetype) {
  try {
    const buf = await fs.readFile(filePath);
    if (mimetype === 'application/pdf') {
      const data = await pdfParse(buf);
      return data.text || '';
    }
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return value || '';
  } catch (err) {
    console.warn('Could not read resume text:', err.message);
    return '';
  }
}

module.exports = { extractText };
