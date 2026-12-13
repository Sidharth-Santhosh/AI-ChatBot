import Groq from 'groq-sdk';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const MODEL_NAME = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const MAX_HISTORY_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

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

/**
 * Validates and normalizes incoming chat messages from the client.
 * Only 'user' and 'assistant' roles with non-empty string content are accepted.
 */
function sanitizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return null;
  }

  const sanitized = [];
  for (const msg of messages.slice(-MAX_HISTORY_MESSAGES)) {
    if (!msg || typeof msg !== 'object') {
      return null;
    }
    if (msg.role !== 'user' && msg.role !== 'assistant') {
      return null;
    }
    if (typeof msg.content !== 'string') {
      return null;
    }
    const trimmed = msg.content.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) {
      return null;
    }
    sanitized.push({ role: msg.role, content: trimmed });
  }

  return sanitized;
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
  const sanitizedMessages = sanitizeMessages(req.body?.messages);
  if (!sanitizedMessages) {
    return res.status(400).json({
      error: 'Invalid request. "messages" must be a non-empty array of { role, content } objects.',
    });
  }

  // 4. Call Groq AI
  try {
    const groq = new Groq({ apiKey });

    const completion = await groq.chat.completions.create({
      model: MODEL_NAME,
      messages: [
        {
          role: 'system',
          content:
            'You are LEO AI, a helpful, clear, and friendly AI assistant. Your name is LEO AI. When asked your name or identity, introduce yourself as LEO AI.',
        },
        ...sanitizedMessages,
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
