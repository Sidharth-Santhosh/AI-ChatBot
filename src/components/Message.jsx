import { useEffect, useRef, useState } from 'react';

/**
 * Splits a text segment by inline `code` and **bold** tokens into React nodes.
 */
function renderInlineFormatting(text, keyPrefix) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={`${keyPrefix}-inline-${idx}`} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={`${keyPrefix}-bold-${idx}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-text-${idx}`}>{part}</span>;
  });
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  }

  return (
    <div className="code-block">
      <div className="code-header">
        <span className="code-lang">{language || 'code'}</span>
        <button type="button" onClick={handleCopyCode} className="code-copy-btn">
          {copied ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Safely renders fenced code blocks (```...```), **bold**, and `inline code`
 * without using dangerouslySetInnerHTML.
 */
function FormattedContent({ content }) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return segments.map((segment, index) => {
    if (segment.startsWith('```') && segment.endsWith('```')) {
      const inner = segment.slice(3, -3);
      const firstNewline = inner.indexOf('\n');
      const hasLang =
        firstNewline > 0 && firstNewline < 24 && !inner.slice(0, firstNewline).includes(' ');
      const language = hasLang ? inner.slice(0, firstNewline).trim() : '';
      const code = hasLang ? inner.slice(firstNewline + 1) : inner.replace(/^\n/, '');

      return <CodeBlock key={`code-${index}`} language={language} code={code} />;
    }

    if (!segment) return null;

    return (
      <div key={`para-${index}`} className="message-text">
        {renderInlineFormatting(segment, `seg-${index}`)}
      </div>
    );
  });
}

export default function Message({
  message,
  userInitials,
  isLastAssistant,
  isTyping,
  onTypingProgress,
  onTypingComplete,
  onRegenerate,
  disabled,
}) {
  const [copied, setCopied] = useState(false);
  const [visibleLength, setVisibleLength] = useState(() =>
    isTyping ? 0 : message.content.length
  );
  const onProgressRef = useRef(onTypingProgress);
  const onCompleteRef = useRef(onTypingComplete);

  useEffect(() => {
    onProgressRef.current = onTypingProgress;
    onCompleteRef.current = onTypingComplete;
  }, [onTypingProgress, onTypingComplete]);

  const isUser = message.role === 'user';

  useEffect(() => {
    if (!isTyping) return;

    const fullText = message.content;
    const totalLength = fullText.length;
    if (totalLength === 0) {
      onCompleteRef.current?.();
      return;
    }

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      onCompleteRef.current?.();
      return;
    }

    // Fast, butter-smooth duration scaled by message length (between 260ms and 1800ms)
    const duration = Math.min(1800, Math.max(260, totalLength * 11));
    let startTime = null;
    let rafId = 0;

    function step(timestamp) {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Slight ease-out curve so the reveal feels natural and fluid
      const eased = 1 - Math.pow(1 - progress, 1.4);
      const nextLength = Math.floor(eased * totalLength);

      setVisibleLength(nextLength);
      onProgressRef.current?.();

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setVisibleLength(totalLength);
        onCompleteRef.current?.();
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isTyping, message.content]);

  const displayedContent = isTyping ? message.content.slice(0, visibleLength) : message.content;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  return (
    <div className={`message-row ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div
        className={`message-avatar ${isUser ? 'avatar-user' : 'avatar-assistant'}`}
        aria-hidden="true"
      >
        {isUser ? (
          userInitials
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z" />
          </svg>
        )}
      </div>

      <div className="message-body">
        <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-assistant'}`}>
          <FormattedContent content={displayedContent} />
          {isTyping && <span className="typing-caret" aria-hidden="true" />}
        </div>

        {!isUser && !isTyping && (
          <div className="message-actions">
            <button
              type="button"
              onClick={handleCopy}
              className="msg-action-btn"
              title="Copy response"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isLastAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                className="msg-action-btn"
                disabled={disabled}
                title="Regenerate response"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                  <path d="M21 3v5h-5" />
                  <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                  <path d="M8 16H3v5" />
                </svg>
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
