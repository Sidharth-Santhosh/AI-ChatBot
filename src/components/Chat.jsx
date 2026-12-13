import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { sendChatMessage } from '../services/chatService';
import { processImageFile, readTextAttachment } from '../utils/fileHelpers';
import CameraModal from './CameraModal';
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
        Array.isArray(c.messages) &&
        c.messages.length > 0
    );
    // Always open on a fresh New Chat while preserving previous chats in the sidebar
    return [createNewChat(), ...valid];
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
  const [forceStopId, setForceStopId] = useState(null);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const showScrollBottomRef = useRef(false);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const attachMenuRef = useRef(null);

  const activeChat = chats.find((chat) => chat.id === activeChatId) || chats[0];
  const userInitials = getUserInitials(user);
  const isBusy = isGenerating || Boolean(typingMessageId);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target)) {
        setAttachMenuOpen(false);
      }
    }
    if (attachMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [attachMenuOpen]);

  useEffect(() => {
    const key = getChatStorageKey(user?.uid);
    if (!key) return;
    const nonEmptyChats = chats.filter((chat) => chat.messages.length > 0).slice(0, 30);
    try {
      localStorage.setItem(key, JSON.stringify(nonEmptyChats));
    } catch {
      // Fallback: strip older image data URLs if localStorage quota is exceeded
      try {
        const textOnlyChats = nonEmptyChats.map((chat) => ({
          ...chat,
          messages: chat.messages.map((m) => ({ ...m, image: undefined })),
        }));
        localStorage.setItem(key, JSON.stringify(textOnlyChats));
      } catch {
        // Ignore if storage is disabled
      }
    }
  }, [chats, user?.uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages.length, isGenerating]);

  const scrollToBottom = useCallback(() => {
    if (showScrollBottomRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, []);

  function handleMessagesScroll() {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const shouldShow = distanceFromBottom > 120 && (activeChat?.messages.length || 0) > 0;
    showScrollBottomRef.current = shouldShow;
    setShowScrollBottom(shouldShow);
  }

  function handleScrollToBottomClick() {
    showScrollBottomRef.current = false;
    setShowScrollBottom(false);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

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
    if (isBusy) return;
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
    if (!activeChat || isBusy) return;
    setError('');
    setTypingMessageId(null);
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === activeChat.id ? { ...chat, title: 'New Chat', messages: [] } : chat
      )
    );
  }

  function handleTypingComplete(msgId, stoppedContent) {
    setTypingMessageId((curr) => (curr === msgId ? null : curr));
    setForceStopId((curr) => (curr === msgId ? null : curr));

    if (typeof stoppedContent === 'string') {
      setChats((prev) =>
        prev.map((chat) => ({
          ...chat,
          messages: chat.messages.map((m) =>
            m.id === msgId ? { ...m, content: stoppedContent } : m
          ),
        }))
      );
    }
  }

  function handleStopGeneration() {
    if (isGenerating) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsGenerating(false);
    }
    if (typingMessageId) {
      setForceStopId(typingMessageId);
    }
  }

  async function submitConversation(conversationToSend, targetChatId) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setForceStopId(null);
    setError('');

    try {
      const idToken = await getIdToken();
      const reply = await sendChatMessage({
        messages: conversationToSend,
        idToken,
        signal: controller.signal,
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
      if (err?.name !== 'AbortError') {
        setError(err.message || 'Failed to get a response. Please try again.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsGenerating(false);
    }
  }

  async function handleImagePicked(file) {
    if (!file) return;
    setError('');
    try {
      const processed = await processImageFile(file);
      setPendingImage(processed);
    } catch (err) {
      setError(err.message || 'Could not process image.');
    }
  }

  async function handleTextFilePicked(file) {
    if (!file) return;
    setError('');
    try {
      const attached = await readTextAttachment(file);
      setPendingFile(attached);
    } catch (err) {
      setError(err.message || 'Could not read attached file.');
    }
  }

  function handleComposerPaste(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        handleImagePicked(file);
        return;
      }
    }
  }

  function handleComposerDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      handleImagePicked(file);
    } else {
      handleTextFilePicked(file);
    }
  }

  async function handleSend(promptText) {
    const isStarter = typeof promptText === 'string';
    const text = (isStarter ? promptText : input).trim();
    const imageToSend = isStarter ? null : pendingImage;
    const fileToSend = isStarter ? null : pendingFile;

    if ((!text && !imageToSend && !fileToSend) || isBusy || !activeChat) return;

    const userMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: text,
      ...(imageToSend ? { image: imageToSend.dataUrl, imageName: imageToSend.name } : {}),
      ...(fileToSend ? { file: fileToSend } : {}),
    };

    const fallbackTitle = imageToSend
      ? imageToSend.name || 'Image analysis'
      : fileToSend?.name || 'New Chat';
    const titleSource = text || fallbackTitle;

    const targetChatId = activeChat.id;
    const updatedMessages = [...activeChat.messages, userMessage];
    const nextTitle =
      activeChat.messages.length === 0
        ? titleSource.length > 34
          ? `${titleSource.slice(0, 34)}...`
          : titleSource
        : activeChat.title;

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === targetChatId
          ? { ...chat, title: nextTitle, messages: updatedMessages }
          : chat
      )
    );

    if (!isStarter) {
      setInput('');
      setPendingImage(null);
      setPendingFile(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    await submitConversation(updatedMessages, targetChatId);
  }

  async function handleRegenerate() {
    if (!activeChat || activeChat.messages.length === 0 || isBusy) return;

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

  async function handleEditMessage(messageIndex, newContent) {
    if (!activeChat || isBusy) return;
    const trimmed = newContent.trim();
    if (!trimmed) return;

    const targetChatId = activeChat.id;
    const updatedMessages = [
      ...activeChat.messages.slice(0, messageIndex),
      { ...activeChat.messages[messageIndex], content: trimmed },
    ];
    const nextTitle =
      messageIndex === 0
        ? trimmed.length > 34
          ? `${trimmed.slice(0, 34)}...`
          : trimmed
        : activeChat.title;

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === targetChatId
          ? { ...chat, title: nextTitle, messages: updatedMessages }
          : chat
      )
    );

    await submitConversation(updatedMessages, targetChatId);
  }

  function handleRetry() {
    if (!activeChat || activeChat.messages.length === 0 || isBusy) return;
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

        <main
          ref={messagesContainerRef}
          className="chat-messages"
          onScroll={handleMessagesScroll}
          aria-live="polite"
        >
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
                  isLastAssistant={index === lastAssistantIndex}
                  isTyping={msg.id === typingMessageId}
                  forceStop={msg.id === forceStopId}
                  onTypingProgress={scrollToBottom}
                  onTypingComplete={(stoppedContent) =>
                    handleTypingComplete(msg.id, stoppedContent)
                  }
                  onRegenerate={handleRegenerate}
                  onEdit={(newContent) => handleEditMessage(index, newContent)}
                  disabled={isBusy}
                />
              ))}

              {isGenerating && (
                <div className="message-row message-assistant">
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
          {showScrollBottom && activeChat?.messages.length > 0 && (
            <button
              type="button"
              className="scroll-bottom-btn"
              onClick={handleScrollToBottomClick}
              aria-label="Scroll to bottom"
              title="Scroll to bottom"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </button>
          )}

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

          {(pendingImage || pendingFile) && (
            <div className="attachment-preview-bar">
              {pendingImage && (
                <div className="attachment-thumb-chip">
                  <img src={pendingImage.dataUrl} alt={pendingImage.name} />
                  <button
                    type="button"
                    className="attachment-remove-btn"
                    onClick={() => setPendingImage(null)}
                    aria-label="Remove image"
                  >
                    ×
                  </button>
                </div>
              )}

              {pendingFile && (
                <div className="attachment-file-chip">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <span className="attachment-file-name">{pendingFile.name}</span>
                  <button
                    type="button"
                    className="attachment-file-remove"
                    onClick={() => setPendingFile(null)}
                    aria-label="Remove file"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              handleImagePicked(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.js,.jsx,.ts,.tsx,.py,.json,.html,.css,.csv,.java,.c,.cpp"
            hidden
            onChange={(e) => {
              handleTextFilePicked(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <form
            className={`chat-composer ${isDragging ? 'composer-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleComposerDrop}
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <div className="attach-menu-wrap" ref={attachMenuRef}>
              <button
                type="button"
                className="attach-trigger-btn"
                onClick={() => setAttachMenuOpen((open) => !open)}
                disabled={isBusy}
                aria-label="Attach image, camera, or file"
                title="Add image, camera, or file"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>

              {attachMenuOpen && (
                <div className="attach-popover" role="menu">
                  <button
                    type="button"
                    className="attach-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      imageInputRef.current?.click();
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <span>Upload Image</span>
                  </button>

                  <button
                    type="button"
                    className="attach-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setCameraOpen(true);
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                    <span>Take Photo (Camera)</span>
                  </button>

                  <button
                    type="button"
                    className="attach-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span>Attach Code / Text File</span>
                  </button>
                </div>
              )}
            </div>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onPaste={handleComposerPaste}
              placeholder="Message LEO AI..."
              aria-label="Message input"
            />
            {isBusy ? (
              <button
                type="button"
                className="send-btn stop-btn"
                onClick={handleStopGeneration}
                aria-label="Stop generating"
                title="Stop generating"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="5" y="5" width="14" height="14" rx="2" />
                </svg>
              </button>
            ) : (
              <button
                type="submit"
                className="send-btn"
                disabled={!input.trim() && !pendingImage && !pendingFile}
                aria-label="Send message"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="12" y1="19" x2="12" y2="5" />
                  <polyline points="5 12 12 5 19 12" />
                </svg>
              </button>
            )}
          </form>

          <p className="composer-hint">AI can make mistakes. Verify important information.</p>
        </footer>
      </div>

      {cameraOpen && (
        <CameraModal
          onCapture={(captured) => setPendingImage(captured)}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
}
