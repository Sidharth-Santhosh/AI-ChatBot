import { useEffect, useRef, useState } from 'react';

const SUPERSCRIPTS = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  n: 'ⁿ',
  i: 'ⁱ',
};

/**
 * Converts common LaTeX math notation (e.g. \(72^2 = 72 \times 72 = 5{,}184\))
 * into clean, human-readable Unicode math when not inside code blocks.
 */
function formatReadableMath(text) {
  if (!text.includes('\\') && !text.includes('^') && !text.includes('{,}')) {
    return text;
  }

  let out = text
    .replace(/\\\[\s*/g, '')
    .replace(/\s*\\\]/g, '')
    .replace(/\\\(\s*/g, '')
    .replace(/\s*\\\)/g, '')
    .replace(/\{,\}/g, ',')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\neq/g, '≠')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\approx/g, '≈')
    .replace(/\\infty/g, '∞')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\rightarrow/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\^\{([0-9ni]+)\}/g, (_, exp) =>
      exp
        .split('')
        .map((ch) => SUPERSCRIPTS[ch] || ch)
        .join('')
    )
    .replace(/\^([0-9ni])/g, (_, ch) => SUPERSCRIPTS[ch] || `^${ch}`);

  return out;
}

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
      return (
        <strong key={`${keyPrefix}-bold-${idx}`}>
          {formatReadableMath(part.slice(2, -2))}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-text-${idx}`}>{formatReadableMath(part)}</span>;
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
 * Renders markdown-style headings, lists, and paragraphs cleanly in React JSX
 * without using dangerouslySetInnerHTML.
 */
function renderMarkdownBlock(text, keyPrefix) {
  const lines = text.split('\n');
  const elements = [];
  let listType = null; // 'ul' | 'ol'
  let listItems = [];

  function flushList(idx) {
    if (listItems.length === 0) return;
    const Tag = listType === 'ol' ? 'ol' : 'ul';
    elements.push(
      <Tag key={`${keyPrefix}-list-${idx}`} className="md-list">
        {listItems}
      </Tag>
    );
    listItems = [];
    listType = null;
  }

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(idx);
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList(idx);
      const level = headingMatch[1].length;
      const cls = level <= 2 ? 'md-heading' : 'md-subheading';
      elements.push(
        <div key={`${keyPrefix}-h-${idx}`} className={cls}>
          {renderInlineFormatting(headingMatch[2], `${keyPrefix}-hi-${idx}`)}
        </div>
      );
      return;
    }

    const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        flushList(idx);
        listType = 'ul';
      }
      listItems.push(
        <li key={`${keyPrefix}-li-${idx}`}>
          {renderInlineFormatting(ulMatch[1], `${keyPrefix}-uli-${idx}`)}
        </li>
      );
      return;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        flushList(idx);
        listType = 'ol';
      }
      listItems.push(
        <li key={`${keyPrefix}-li-${idx}`}>
          {renderInlineFormatting(olMatch[1], `${keyPrefix}-oli-${idx}`)}
        </li>
      );
      return;
    }

    flushList(idx);
    elements.push(
      <p key={`${keyPrefix}-p-${idx}`} className="md-paragraph">
        {renderInlineFormatting(line, `${keyPrefix}-pi-${idx}`)}
      </p>
    );
  });

  flushList('end');
  return elements;
}

/**
 * Safely renders fenced code blocks (```...```), headings, lists, **bold**, and `inline code`.
 */
function FormattedContent({ content, isUser }) {
  if (isUser) {
    return <div className="message-text">{content}</div>;
  }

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

    if (!segment.trim()) return null;

    return (
      <div key={`md-${index}`} className="md-block">
        {renderMarkdownBlock(segment, `seg-${index}`)}
      </div>
    );
  });
}

export default function Message({
  message,
  isLastAssistant,
  isTyping,
  forceStop,
  onTypingProgress,
  onTypingComplete,
  onRegenerate,
  onEdit,
  disabled,
}) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(message.content);
  const [visibleLength, setVisibleLength] = useState(() =>
    isTyping ? 0 : message.content.length
  );
  const visibleLengthRef = useRef(visibleLength);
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

    if (forceStop) {
      const partial = fullText.slice(0, visibleLengthRef.current).trimEnd();
      onCompleteRef.current?.(partial || 'Generation stopped.');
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

      visibleLengthRef.current = nextLength;
      setVisibleLength(nextLength);
      onProgressRef.current?.();

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        visibleLengthRef.current = totalLength;
        setVisibleLength(totalLength);
        onCompleteRef.current?.();
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isTyping, forceStop, message.content]);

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

  function handleStartEdit() {
    if (disabled) return;
    setDraftText(message.content);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setIsEditing(false);
    setDraftText(message.content);
  }

  function handleSaveEdit(e) {
    e?.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || disabled) return;
    setIsEditing(false);
    if (trimmed !== message.content) {
      onEdit?.(trimmed);
    }
  }

  function handleEditKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  }

  return (
    <div className={`message-row ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div className="message-body">
        {isUser && isEditing ? (
          <form className="edit-message-box" onSubmit={handleSaveEdit}>
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={handleEditKeyDown}
              rows={Math.min(6, Math.max(2, draftText.split('\n').length))}
              autoFocus
              aria-label="Edit message"
            />
            <div className="edit-message-actions">
              <button
                type="button"
                className="edit-cancel-btn"
                onClick={handleCancelEdit}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="edit-save-btn"
                disabled={!draftText.trim() || disabled}
              >
                Save &amp; Send
              </button>
            </div>
          </form>
        ) : (
          <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-assistant'}`}>
            {isUser && message.image && (
              <img
                src={message.image}
                alt={message.imageName || 'Uploaded attachment'}
                className="message-image-preview"
              />
            )}
            {isUser && message.file?.name && (
              <div className="message-file-chip">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span>{message.file.name}</span>
              </div>
            )}
            {displayedContent && (
              <FormattedContent content={displayedContent} isUser={isUser} />
            )}
            {isTyping && <span className="typing-caret" aria-hidden="true" />}
          </div>
        )}

        {isUser && !isEditing && (
          <div className="user-message-actions">
            <button
              type="button"
              onClick={handleCopy}
              className="user-action-btn"
              title={copied ? 'Copied' : 'Copy message'}
              aria-label={copied ? 'Copied' : 'Copy message'}
            >
              {copied ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={handleStartEdit}
              className="user-action-btn"
              disabled={disabled}
              title="Edit message"
              aria-label="Edit message"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
              </svg>
            </button>
          </div>
        )}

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
