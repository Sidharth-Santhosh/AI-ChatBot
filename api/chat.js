import Groq from 'groq-sdk';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const TEXT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const VISION_MODEL = process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b';
const MAX_HISTORY_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_IMAGE_DATA_URL_LENGTH = 2_500_000;
const MAX_VISION_IMAGES_PER_REQUEST = 3;
const MAX_FILE_TEXT_LENGTH = 12000;

/**
 * Initializes Firebase Admin SDK once per serverless instance
 * and returns the Admin Auth client.
 */
function getFirebaseAdminAuth() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ?.trim()
    .replace(/^"|"$/g, '')
    .replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Firebase Admin credentials are missing from environment variables.');
  }

  if (getApps().length === 0) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  }

  return getAuth();
}

/**
 * Verifies the Bearer Firebase ID token from the Authorization header.
 */
async function verifyRequestUser(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return null;
  }

  const adminAuth = getFirebaseAdminAuth();
  return adminAuth.verifyIdToken(idToken);
}

function isValidImageDataUrl(value) {
  return (
    typeof value === 'string' &&
    value.length <= MAX_IMAGE_DATA_URL_LENGTH &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

/**
 * Validates and normalizes incoming chat messages from the client.
 * Supports optional image data URLs and text/code file attachments on user messages.
 */
function sanitizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return null;
  }

  const recent = messages.slice(-MAX_HISTORY_MESSAGES);
  const sanitized = [];

  for (const msg of recent) {
    if (!msg || typeof msg !== 'object') {
      return null;
    }
    if (msg.role !== 'user' && msg.role !== 'assistant') {
      return null;
    }

    const rawText = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (rawText.length > MAX_MESSAGE_LENGTH) {
      return null;
    }

    const hasImage = msg.role === 'user' && Boolean(msg.image);
    if (hasImage && !isValidImageDataUrl(msg.image)) {
      return null;
    }

    let fileSection = '';
    if (msg.role === 'user' && msg.file && typeof msg.file === 'object') {
      const fileName =
        typeof msg.file.name === 'string' ? msg.file.name.trim().slice(0, 120) : 'attachment.txt';
      const fileContent =
        typeof msg.file.content === 'string'
          ? msg.file.content.slice(0, MAX_FILE_TEXT_LENGTH)
          : '';
      if (fileContent.trim()) {
        fileSection = `\n\n[Attached file: ${fileName}]\n\`\`\`\n${fileContent}\n\`\`\``;
      }
    }

    if (!rawText && !hasImage && !fileSection) {
      return null;
    }

    const combinedText = `${rawText || (hasImage ? 'Please analyze this image.' : 'Please review this attached file.')}${fileSection}`;

    sanitized.push({
      role: msg.role,
      text: combinedText,
      image: hasImage ? msg.image : null,
    });
  }

  // Keep at most the 3 newest images to satisfy Groq vision limits
  let imagesKept = 0;
  for (let i = sanitized.length - 1; i >= 0; i -= 1) {
    if (sanitized[i].image) {
      if (imagesKept < MAX_VISION_IMAGES_PER_REQUEST) {
        imagesKept += 1;
      } else {
        sanitized[i].image = null;
      }
    }
  }

  const usesVision = imagesKept > 0;
  const formatted = sanitized.map((item) => {
    if (item.image) {
      return {
        role: item.role,
        content: [
          { type: 'text', text: item.text },
          { type: 'image_url', image_url: { url: item.image } },
        ],
      };
    }
    return { role: item.role, content: item.text };
  });

  return { formatted, usesVision };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  // 1. Verify Firebase authentication token
  try {
    const decodedUser = await verifyRequestUser(req);
    if (!decodedUser) {
      return res.status(401).json({ error: 'Unauthorized. Please log in to continue.' });
    }
  } catch (authError) {
    if (authError?.message?.includes('Firebase Admin credentials')) {
      return res.status(500).json({ error: 'Server configuration error: Firebase Admin is not configured.' });
    }
    return res.status(401).json({ error: 'Unauthorized. Invalid or expired session token.' });
  }

  // 2. Verify Groq API key
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server configuration error: GROQ_API_KEY is missing.' });
  }

  // 3. Validate user messages
  const parsed = sanitizeMessages(req.body?.messages);
  if (!parsed) {
    return res.status(400).json({
      error: 'Invalid request. "messages" must be a non-empty array of valid message objects.',
    });
  }

  // 4. Call Groq AI (automatically switch to vision model if images are present)
  try {
    const groq = new Groq({ apiKey });

    const rawDateTime =
      typeof req.body?.clientTime?.dateTime === 'string'
        ? req.body.clientTime.dateTime.trim().slice(0, 100)
        : new Date().toUTCString();
    const rawTimeZone =
      typeof req.body?.clientTime?.timeZone === 'string'
        ? req.body.clientTime.timeZone.trim().slice(0, 80)
        : 'UTC';

    const completion = await groq.chat.completions.create({
      model: parsed.usesVision ? VISION_MODEL : TEXT_MODEL,
      messages: [
        {
          role: 'system',
          content:
            `You are LEO AI, a helpful, clear, and friendly AI assistant. Your name is LEO AI. When asked your name or identity, introduce yourself as LEO AI. ` +
            `The user's current local date and time is ${rawDateTime} (${rawTimeZone}). Use this when asked about the current time, day, or date. ` +
            `For math and calculations, write clean plain text with Unicode symbols (such as ×, ÷, ², ³, √, ±, ≈, ≤, ≥, π) and normal numbers (like 5,184) instead of LaTeX delimiters like \\( \\), \\[ \\], or {,}.`,
        },
        ...parsed.formatted,
      ],
      temperature: 0.7,
      max_tokens: 1024,
    });

    const reply = completion.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'AI service returned an empty response.' });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error('Groq API error:', error?.message || error);
    return res.status(500).json({ error: 'Failed to generate AI response. Please try again.' });
  }
}
