import handler from '../api/chat.js';

// Mock Express/Vercel req and res objects to test api/chat.js locally
const mockReq = {
  method: 'POST',
  body: {
    messages: [
      { role: 'user', content: 'Say "Groq is connected!" in one short sentence.' },
    ],
  },
};

const mockRes = {
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    console.log('Status:', this.statusCode);
    console.log('Response:', payload);
    return this;
  },
};

console.log('Testing /api/chat with Groq...');
await handler(mockReq, mockRes);
