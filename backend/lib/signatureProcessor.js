const sharp = require('sharp');
const crypto = require('crypto');

const SUPPORTED_MAGIC = [
  { type: 'jpeg', check: (b) => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF },
  { type: 'png', check: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47 },
  { type: 'webp', check: (b) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
  {
    type: 'heic',
    check: (b) => {
      if (b.length < 16) return false;
      const ftyp = b.toString('ascii', 4, 8);
      const brand = b.toString('ascii', 8, 16);
      return ftyp === 'ftyp' && /heic|heix|mif1|msf1|hevc/i.test(brand);
    }
  }
];

function sniffMime(buffer) {
  if (!buffer || buffer.length < 4) return null;
  for (const item of SUPPORTED_MAGIC) {
    if (item.check(buffer)) return item.type;
  }
  return null;
}

function parseHexColor(hex = '#1b2a4a') {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16)
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return [27, 42, 74]; // Default DHR Blue-Black #1b2a4a
}

/**
 * Server-side signature extraction and paper removal:
 * 1. Sniffs real MIME type from magic bytes (re-encodes EXIF orientation).
 * 2. Background estimation via heavy gaussian blur to divide out shadows and yellowed paper.
 * 3. Soft alpha curve preserving thin pen strokes with 0 halo.
 * 4. Recolors ink to clean professional pen colors (#1b2a4a, #111111, #1d4ed8).
 * 5. Rejects blank, faint, too-small, or noisy/table photos with clear messages.
 */
async function processSignature(inputBuffer, options = {}) {
  if (!Buffer.isBuffer(inputBuffer)) {
    throw new Error('Invalid input: expected image buffer');
  }

  if (inputBuffer.length > 8 * 1024 * 1024) {
    throw new Error('Image file is too large. Maximum size is 8 MB.');
  }

  const detectedFormat = sniffMime(inputBuffer);
  if (!detectedFormat) {
    throw new Error('Invalid file format. Please upload a genuine JPG, PNG, WebP, or HEIC image.');
  }

  const threshold = typeof options.threshold === 'number' ? Math.max(0.02, Math.min(0.40, options.threshold)) : 0.12;
  const thickness = typeof options.thickness === 'number' ? Math.max(0.5, Math.min(2.5, options.thickness)) : 1.0;
  const darkness = typeof options.darkness === 'number' ? Math.max(0.5, Math.min(2.5, options.darkness)) : 1.1;
  const inkHex = options.inkColor || '#1b2a4a';
  const [inkR, inkG, inkB] = parseHexColor(inkHex);

  // Auto-rotate by EXIF and strip metadata
  let pipeline = sharp(inputBuffer).rotate();

  // Resize giant photos to a manageable dimension while retaining full signature crispness
  const meta = await pipeline.metadata();
  if ((meta.width && meta.width > 1800) || (meta.height && meta.height > 1800)) {
    pipeline = pipeline.resize({ width: 1600, height: 1600, fit: 'inside' });
  }

  // Ensure PNG/RGB base
  const orientedBuffer = await pipeline.toBuffer();

  // 1. Grayscale raw data
  const { data: grayData, info: { width, height } } = await sharp(orientedBuffer)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 2. Heavy blur to estimate background illumination field (shadows, gradients, yellowish paper)
  const blurRadius = Math.max(15, Math.min(35, Math.round(Math.min(width, height) / 25)));
  const { data: blurData } = await sharp(orientedBuffer)
    .grayscale()
    .blur(blurRadius)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const numPixels = width * height;
  const rgbaBuffer = Buffer.alloc(numPixels * 4);

  let darkPixelCount = 0;
  let maxDarkness = 0;
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const orig = grayData[idx];
      const bg = Math.max(blurData[idx], 1);

      // Normalized reflectance: paper ~= 1.0, ink < 1.0
      const ratio = orig / bg;
      const d = Math.max(0, 1.0 - ratio);

      if (d > maxDarkness) maxDarkness = d;

      let alpha = 0;
      if (d > threshold) {
        // Soft curve for ink strokes
        const u = (d - threshold) / (1.0 - threshold);
        // Thickness/darkness curve
        const curve = Math.pow(Math.min(1.0, u * darkness), 1.0 / thickness);
        alpha = Math.min(255, Math.max(0, Math.round(curve * 255)));

        if (alpha > 25) {
          darkPixelCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      const outIdx = idx * 4;
      rgbaBuffer[outIdx + 0] = inkR;
      rgbaBuffer[outIdx + 1] = inkG;
      rgbaBuffer[outIdx + 2] = inkB;
      rgbaBuffer[outIdx + 3] = alpha;
    }
  }

  // Validation & Rejection criteria
  if (darkPixelCount < 100) {
    throw new Error('No signature detected. The image appears to be blank. Please sign clearly on plain white paper.');
  }

  if (maxDarkness < 0.18) {
    throw new Error('Signature is too faint. Please sign with a darker pen or improve lighting.');
  }

  const strokeWidth = maxX - minX;
  const strokeHeight = maxY - minY;

  if (strokeWidth < 90) {
    throw new Error('Signature is too small (width under 100px). Please crop closer or upload a higher resolution photo.');
  }

  const strokeArea = strokeWidth * strokeHeight;
  const imageArea = width * height;

  // Too much darkness: dark table, photo of desktop, solid dark background, or full paragraphs of text
  if (darkPixelCount / strokeArea > 0.65 || darkPixelCount / imageArea > 0.40) {
    throw new Error('The image contains too much background noise or text. Please capture only a single signature on plain white paper.');
  }

  // Margin around the cropped signature
  const margin = Math.max(12, Math.round(strokeHeight * 0.1));
  const cropX = Math.max(0, minX - margin);
  const cropY = Math.max(0, minY - margin);
  const cropW = Math.min(width - cropX, (maxX - minX) + 2 * margin);
  const cropH = Math.min(height - cropY, (maxY - minY) + 2 * margin);

  // Final scale to standard height (240px)
  const targetHeight = options.targetHeight || 240;
  const processedBuffer = await sharp(rgbaBuffer, { raw: { width, height, channels: 4 } })
    .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
    .resize({ height: targetHeight, fit: 'inside' })
    .png()
    .toBuffer();

  const finalMeta = await sharp(processedBuffer).metadata();
  const sha256 = crypto.createHash('sha256').update(processedBuffer).digest('hex');

  return {
    buffer: processedBuffer,
    width: finalMeta.width,
    height: finalMeta.height,
    sha256,
    inkColor: inkHex,
    stats: {
      originalWidth: width,
      originalHeight: height,
      detectedStrokes: darkPixelCount,
      maxDarkness: Math.round(maxDarkness * 100) / 100,
    }
  };
}

module.exports = {
  processSignature,
  sniffMime,
  parseHexColor,
};

