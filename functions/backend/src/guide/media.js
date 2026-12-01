'use strict';

const signatures = {
  'image/jpeg': bytes => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  'image/png': bytes => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'image/webp': bytes => bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
  'image/heic': bytes => bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(bytes.toString('ascii', 8, 12)),
  'video/mp4': bytes => bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp' && /^(isom|iso2|mp41|mp42|avc1|M4V |qt  )$/.test(bytes.toString('ascii', 8, 12)),
};

function validateMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || !signatures[mimeType]?.(buffer)) { const error = new Error('Uploaded file bytes do not match the declared media type.'); error.status = 415; error.code = 'MEDIA_TYPE_MISMATCH'; throw error; }
  return true;
}

function stripJpegExif(buffer) {
  validateMagicBytes(buffer, 'image/jpeg');
  const chunks = [buffer.subarray(0, 2)]; let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) { chunks.push(buffer.subarray(offset)); break; }
    let markerOffset = offset; while (buffer[markerOffset] === 0xff) markerOffset++;
    const marker = buffer[markerOffset];
    if (marker === 0xda || marker === 0xd9) { chunks.push(buffer.subarray(offset)); break; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { chunks.push(buffer.subarray(offset, markerOffset + 1)); offset = markerOffset + 1; continue; }
    if (markerOffset + 2 >= buffer.length) { chunks.push(buffer.subarray(offset)); break; }
    const length = buffer.readUInt16BE(markerOffset + 1); const end = markerOffset + 1 + length;
    if (end > buffer.length || length < 2) { chunks.push(buffer.subarray(offset)); break; }
    if (marker !== 0xe1) chunks.push(buffer.subarray(offset, end));
    offset = end;
  }
  return Buffer.concat(chunks);
}

module.exports = { validateMagicBytes, stripJpegExif };
