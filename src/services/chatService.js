/**
 * Sends the current conversation history to the protected /api/chat endpoint.
 * Attaches the user's Firebase ID token so the backend can verify authentication.
 */
export async function sendChatMessage({ messages, idToken, signal }) {
  if (!idToken) {
    throw new Error('Authentication required. Please log in again.');
  }

  let response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        clientTime: {
          dateTime: new Date().toLocaleString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
          }),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        },
        messages: messages.map((msg) => ({
          role: msg.role,
          content: msg.content,
          ...(msg.image ? { image: msg.image } : {}),
          ...(msg.file ? { file: msg.file } : {}),
        })),
      }),
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new Error('Network error. Please check your internet connection and try again.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || `Request failed with status ${response.status}.`);
  }

  if (!data?.reply) {
    throw new Error('No response received from the AI assistant.');
  }

  return data.reply;
}
