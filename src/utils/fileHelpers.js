const MAX_IMAGE_DIMENSION = 1024;
const MIN_IMAGE_DIMENSION = 32;
const MAX_TEXT_FILE_BYTES = 50 * 1024;
const MAX_TEXT_CHARS = 12000;

/**
 * Resizes and compresses an image File or HTMLVideoElement frame into a
 * base64 JPEG/PNG data URL safe for Groq Vision and Vercel payloads.
 */
export function processImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, or GIF).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      img.onload = () => {
        if (img.width < MIN_IMAGE_DIMENSION || img.height < MIN_IMAGE_DIMENSION) {
          reject(new Error('Image must be at least 32×32 pixels.'));
          return;
        }

        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.width, img.height));
        const targetWidth = Math.max(MIN_IMAGE_DIMENSION, Math.round(img.width * scale));
        const targetHeight = Math.max(MIN_IMAGE_DIMENSION, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          name: file.name || 'image.jpg',
          dataUrl,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Captures the current frame from a live <video> element into a compressed JPEG data URL.
 */
export function captureVideoFrame(videoEl) {
  if (!videoEl || videoEl.videoWidth < MIN_IMAGE_DIMENSION || videoEl.videoHeight < MIN_IMAGE_DIMENSION) {
    throw new Error('Camera feed is not ready yet.');
  }

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(videoEl.videoWidth, videoEl.videoHeight));
  const width = Math.round(videoEl.videoWidth * scale);
  const height = Math.round(videoEl.videoHeight * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, width, height);

  return {
    name: `camera-${Date.now()}.jpg`,
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
  };
}

/**
 * Reads a text or code file client-side so LEO AI can inspect its contents.
 */
export async function readTextAttachment(file) {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size > MAX_TEXT_FILE_BYTES) {
    throw new Error('Text/code file must be under 50 KB.');
  }

  const text = await file.text();
  if (!text.trim()) {
    throw new Error('The selected file is empty.');
  }

  return {
    name: file.name,
    content: text.slice(0, MAX_TEXT_CHARS),
  };
}
