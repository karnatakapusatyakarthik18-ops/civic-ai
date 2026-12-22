/**
 * Client-side Image Authenticity & Fake Evidence Screening Engine.
 * Performs transparent heuristic & forensic checks in the browser:
 *  1. SHA-256 hash duplicate check (catches reused photos & before/after reuse)
 *  2. JPEG EXIF marker presence check (real camera photos usually include EXIF)
 *  3. Filename signal check (screenshots, web downloads, AI-tool exports)
 *  4. Offscreen canvas pixel variance / entropy check (blank, solid, synthetic images)
 *  5. Resolution & compression anomaly check (tiny thumbnails / extreme compression)
 *
 * Note: Heuristic screening assists human review; it is not a guarantee of authenticity.
 */

const SUSPICIOUS_FILENAME_TERMS = [
  'screenshot',
  'screen shot',
  'whatsapp',
  'stock',
  'shutterstock',
  'getty',
  'unsplash',
  'pexels',
  'freepik',
  'ai_gen',
  'midjourney',
  'dalle',
  'chatgpt',
  'gemini',
  'edited',
  'photoshop',
  'canva',
  'meme',
  'fake',
  'sample',
  'download',
];

async function sha256Hex(buffer) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple deterministic fallback if subtle crypto is unavailable
  const bytes = new Uint8Array(buffer);
  let h = 2166136261;
  for (let i = 0; i < Math.min(bytes.length, 4096); i += 1) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return `fallback-${(h >>> 0).toString(16)}`;
}

function hasJpegExifHeader(buffer) {
  const view = new Uint8Array(buffer);
  if (view.length < 4 || view[0] !== 0xff || view[1] !== 0xd8) {
    return false; // Not a JPEG
  }
  let offset = 2;
  while (offset + 4 < view.length && offset < 65536) {
    if (view[offset] !== 0xff) break;
    const marker = view[offset + 1];
    if (marker === 0xe1) {
      // Check for "Exif" ASCII signature
      if (
        offset + 9 < view.length &&
        view[offset + 4] === 0x45 &&
        view[offset + 5] === 0x78 &&
        view[offset + 6] === 0x69 &&
        view[offset + 7] === 0x66
      ) {
        return true;
      }
    }
    const segLen = (view[offset + 2] << 8) | view[offset + 3];
    if (segLen < 2) break;
    offset += 2 + segLen;
  }
  return false;
}

function analyzeCanvasPixels(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const sampleW = Math.min(128, Math.max(16, width));
      const sampleH = Math.min(128, Math.max(16, height));
      const canvas = document.createElement('canvas');
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ width, height, variance: 50, uniformRatio: 0 });
        return;
      }
      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
      const totalPixels = sampleW * sampleH;
      let sum = 0;
      let sumSq = 0;
      let flatNeighbors = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        sum += lum;
        sumSq += lum * lum;
        if (i >= 4) {
          const prevLum = 0.299 * data[i - 4] + 0.587 * data[i - 3] + 0.114 * data[i - 2];
          if (Math.abs(lum - prevLum) < 2) flatNeighbors += 1;
        }
      }
      const mean = sum / totalPixels;
      const variance = Math.max(0, sumSq / totalPixels - mean * mean);
      const uniformRatio = flatNeighbors / Math.max(1, totalPixels - 1);
      resolve({ width, height, variance: Math.sqrt(variance), uniformRatio });
    };
    img.onerror = () => resolve({ width: 0, height: 0, variance: 0, uniformRatio: 1 });
    img.src = dataUrl;
  });
}

export async function hashDataUrl(dataUrl) {
  if (!dataUrl) return '';
  const encoder = new TextEncoder();
  const bytes = encoder.encode(dataUrl);
  return sha256Hex(bytes.buffer);
}

export async function analyzeEvidenceImage(file, dataUrl, existingHashes = []) {
  const buffer = await file.arrayBuffer();
  const hash = await sha256Hex(buffer);
  const pixelStats = await analyzeCanvasPixels(dataUrl);
  const lowerName = (file.name || '').toLowerCase();
  const isJpeg = file.type === 'image/jpeg';
  const hasExif = isJpeg ? hasJpegExifHeader(buffer) : false;

  let score = 92; // Start high, deduct for forensic anomalies
  const flags = [];

  // 1. Duplicate / Reused Photo Check
  if (existingHashes.includes(hash)) {
    score -= 60;
    flags.push({
      severity: 'high',
      text: 'Exact duplicate photo detected (already submitted as evidence).',
    });
  }

  // 2. Suspicious Filename Indicators
  const matchedTerm = SUSPICIOUS_FILENAME_TERMS.find((term) => lowerName.includes(term));
  if (matchedTerm) {
    score -= 28;
    flags.push({
      severity: 'medium',
      text: `Filename suggests web/edited/screenshot source ("${matchedTerm}").`,
    });
  }

  // 3. Resolution Check
  if (pixelStats.width < 320 || pixelStats.height < 240) {
    score -= 25;
    flags.push({
      severity: 'medium',
      text: `Very low resolution (${pixelStats.width}×${pixelStats.height}px) — possible thumbnail or cropped web image.`,
    });
  }

  // 4. Flat / Solid / Synthetic Graphics Check
  if (pixelStats.variance < 12) {
    score -= 45;
    flags.push({
      severity: 'high',
      text: 'Near-blank or solid-color image detected (extremely low visual variance).',
    });
  } else if (pixelStats.uniformRatio > 0.78) {
    score -= 22;
    flags.push({
      severity: 'medium',
      text: 'High flat-color ratio — resembles a screenshot, graphic, or synthetic image rather than a camera photo.',
    });
  }

  // 5. EXIF Camera Metadata Check (JPEG only)
  if (isJpeg && !hasExif) {
    score -= 14;
    flags.push({
      severity: 'low',
      text: 'No camera EXIF metadata found (often stripped by web downloads, editors, or AI generators).',
    });
  }

  // 6. Extreme compression / tiny file size check
  const bytesPerPixel = file.size / Math.max(1, pixelStats.width * pixelStats.height);
  if (bytesPerPixel < 0.04 && file.size > 0) {
    score -= 18;
    flags.push({
      severity: 'medium',
      text: 'Unusually low file density — image may be heavily re-compressed or manipulated.',
    });
  }

  const finalScore = Math.max(5, Math.min(99, Math.round(score)));
  const verdict =
    finalScore >= 75 ? 'likely_authentic' : finalScore >= 48 ? 'needs_review' : 'suspicious';

  const label =
    verdict === 'likely_authentic'
      ? 'Looks Authentic'
      : verdict === 'needs_review'
        ? 'Needs Manual Review'
        : 'Suspicious / Flagged Fake';

  return {
    hash,
    fileName: file.name,
    score: finalScore,
    verdict,
    label,
    hasExif,
    width: pixelStats.width,
    height: pixelStats.height,
    flags,
    checkedAt: new Date().toISOString(),
  };
}
