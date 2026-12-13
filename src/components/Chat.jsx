import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { sendChatMessage } from '../services/chatService';
import Message from './Message';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

const STARTER_CARDS = [
  {
    id: 'explain',
    title: 'Explain a complex topic',
    description: 'Break down neural networks, APIs, or algorithms into clear steps.',
    prompt: 'Explain how REST APIs and authentication tokens work in simple terms.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
      </svg>
    ),
  },
  {
    id: 'code',
    title: 'Write code',
    description: 'Generate React components, debug errors, or refactor functions.',
    prompt: 'Write a clean React hook example for debouncing a search input.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    id: 'ideas',
    title: 'Generate creative ideas',
    description: 'Brainstorm project concepts, essay angles, or UI improvements.',
    prompt: 'Give me 5 unique feature ideas for a college AI mini-project.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z" />
        <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
      </svg>
    ),
  },
  {
    id: 'learn',
    title: 'Help me learn something new',
    description: 'Build a structured study guide or quiz yourself on any subject.',
    prompt: 'Create a quick 5-minute study guide comparing SQL and NoSQL databases.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
];

function createNewChat() {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title: 'New Chat',
    messages: [],
  };
}

function getChatStorageKey(uid) {
  return uid ? `leo-chats-${uid}` : null;
}

function loadUserChats(uid) {
  const key = getChatStorageKey(uid);
  if (!key) return [createNewChat()];

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [createNewChat()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createNewChat()];
    }
    const valid = parsed.filter(
      (c) =>
        c &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        Array.isArray(c.messages)
    );
    return valid.length > 0 ? valid : [createNewChat()];
  } catch {
    return [createNewChat()];
  }
}

function getUserInitials(user) {
  const name = user?.displayName?.trim();
  if (name) {
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const emailName = user?.email?.split('@')[0] || 'U';
  return emailName.slice(0, 2).toUpperCase();
}

export default function Chat({ theme, onToggleTheme }) {
  const { user, logout, getIdToken } = useAuth();

  const [chats, setChats] = useState(() => loadUserChats(user?.uid));
  const [activeChatId, setActiveChatId] = useState(() => chats[0].id);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [typingMessageId, setTypingMessageId] = useState(null);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const activeChat = chats.find((chat) => chat.id === activeChatId) || chats[0];
  const userInitials = getUserInitials(user);

  useEffect(() => {
    const key = getChatStorageKey(user?.uid);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(chats.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [chats, user?.uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages.length, isGenerating]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, []);

  function handleNewChat() {
    setError('');
    setTypingMessageId(null);
    setSidebarOpen(false);
    if (activeChat && activeChat.messages.length === 0) {
      textareaRef.current?.focus();
      return;
    }
    const freshChat = createNewChat();
    setChats((prev) => [freshChat, ...prev]);
    setActiveChatId(freshChat.id);
    textareaRef.current?.focus();
  }

  function handleSelectChat(chatId) {
    setActiveChatId(chatId);
    setTypingMessageId(null);
    setError('');
    setSidebarOpen(false);
  }

  function handleDeleteChat(chatId) {
    if (isGenerating) return;
    setError('');
    setChats((prev) => {
      const remaining = prev.filter((chat) => chat.id !== chatId);
      if (remaining.length === 0) {
        const fresh = createNewChat();
        setActiveChatId(fresh.id);
        return [fresh];
      }
      if (activeChatId === chatId) {
        setActiveChatId(remaining[0].id);
      }
      return remaining;
    });
  }

  function handleClearChat() {
    if (!activeChat || isGenerating) return;
    setError('');
    setTypingMessageId(null);
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === activeChat.id ? { ...chat, title: 'New Chat', messages: [] } : chat
      )
    );
  }

  async function submitConversation(conversationToSend, targetChatId) {
    setIsGenerating(true);
    setError('');

    try {
      const idToken = await getIdToken();
      const reply = await sendChatMessage({
        messages: conversationToSend,
        idToken,
      });

      const assistantMessage = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: reply,
      };

      setTypingMessageId(assistantMessage.id);
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? { ...chat, messages: [...chat.messages, assistantMessage] }
            : chat
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to get a response. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSend(promptText) {
    const text = (typeof promptText === 'string' ? promptText : input).trim();
    if (!text || isGenerating || !activeChat) return;

    const userMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: text,
    };

    const targetChatId = activeChat.id;
    const updatedMessages = [...activeChat.messages, userMessage];
    const nextTitle =
      activeChat.messages.length === 0
        ? text.length > 34
          ? `${text.slice(0, 34)}...`
          : text
        : activeChat.title;

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === targetChatId
          ? { ...chat, title: nextTitle, messages: updatedMessages }
          : chat
      )
    );

    if (typeof promptText !== 'string') {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    await submitConversation(updatedMessages, targetChatId);
  }

  async function handleRegenerate() {
    if (!activeChat || activeChat.messages.length === 0 || isGenerating) return;

    // Remove the trailing assistant reply so we resend the same user prompt cleanly
    const msgs = activeChat.messages;
    const lastMsg = msgs[msgs.length - 1];
    const trimmedConversation = lastMsg.role === 'assistant' ? msgs.slice(0, -1) : msgs;
    if (trimmedConversation.length === 0) return;

    const targetChatId = activeChat.id;
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === targetChatId ? { ...chat, messages: trimmedConversation } : chat
      )
    );

    await submitConversation(trimmedConversation, targetChatId);
  }

  function handleRetry() {
    if (!activeChat || activeChat.messages.length === 0 || isGenerating) return;
    const lastMessage = activeChat.messages[activeChat.messages.length - 1];
    if (lastMessage.role !== 'user') return;
    submitConversation(activeChat.messages, activeChat.id);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleInputChange(e) {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  }

  const canRetry =
    Boolean(error) &&
    activeChat?.messages.length > 0 &&
    activeChat.messages[activeChat.messages.length - 1].role === 'user';

  const lastAssistantIndex = activeChat
    ? activeChat.messages.map((m) => m.role).lastIndexOf('assistant')
    : -1;

  return (
    <div className="chat-layout">
      <Sidebar
        chats={chats}
        activeChatId={activeChat?.id}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onNewChat={handleNewChat}
        user={user}
        userInitials={userInitials}
        onLogout={logout}
        theme={theme}
        onToggleTheme={onToggleTheme}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="chat-main">
        <Navbar
          chatTitle={activeChat?.title}
          hasMessages={(activeChat?.messages.length || 0) > 0}
          onClearChat={handleClearChat}
          onNewChat={handleNewChat}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />

        <main className="chat-messages" aria-live="polite">
          {activeChat?.messages.length === 0 ? (
            <div className="empty-state">
              <div className="leo-badge leo-badge-lg" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z" />
                </svg>
              </div>
              <h2>What can I help you with today?</h2>
              <p>Ask anything. Explore ideas. Get things done.</p>

              <div className="starter-grid">
                {STARTER_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className="starter-card"
                    onClick={() => handleSend(card.prompt)}
                  >
                    <div className="starter-card-title">
                      <span className="starter-icon" aria-hidden="true">
                        {card.icon}
                      </span>
                      <span>{card.title}</span>
                    </div>
                    <p className="starter-card-desc">{card.description}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {activeChat.messages.map((msg, index) => (
                <Message
                  key={msg.id}
                  message={msg}
                  userInitials={userInitials}
                  isLastAssistant={index === lastAssistantIndex}
                  isTyping={msg.id === typingMessageId}
                  onTypingProgress={scrollToBottom}
                  onTypingComplete={() =>
                    setTypingMessageId((curr) => (curr === msg.id ? null : curr))
                  }
                  onRegenerate={handleRegenerate}
                  disabled={isGenerating || Boolean(typingMessageId)}
                />
              ))}

              {isGenerating && (
                <div className="message-row message-assistant">
                  <div className="message-avatar avatar-assistant" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z" />
                    </svg>
                  </div>
                  <div className="message-body">
                    <div className="thinking-pill" aria-label="LEO is thinking">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="thinking-label">LEO is thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        <footer className="chat-composer-wrapper">
          {error && (
            <div className="chat-error-banner" role="alert">
              <span>{error}</span>
              <div className="chat-error-actions">
                {canRetry && (
                  <button type="button" onClick={handleRetry} className="error-action-btn">
                    Retry
                  </button>
                )}
                <button type="button" onClick={() => setError('')} className="error-dismiss-btn">
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Message LEO AI..."
              aria-label="Message input"
              disabled={isGenerating}
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!input.trim() || isGenerating}
              aria-label="Send message"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
            </button>
          </form>

          <p className="composer-hint">AI can make mistakes. Verify important information.</p>
        </footer>
      </div>
    </div>
  );
}
