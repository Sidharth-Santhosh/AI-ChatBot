import LeoLogo from './LeoLogo';

export default function Navbar({
  chatTitle,
  hasMessages,
  onClearChat,
  onNewChat,
  onToggleSidebar,
  theme,
  onToggleTheme,
}) {
  return (
    <header className="chat-navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="navbar-brand-group">
          <LeoLogo variant="icon" className="leo-logo-navbar" />
          <span className="navbar-brand-text">LEO AI</span>
          <span className="model-badge">Groq</span>
        </div>
      </div>

      <div className="navbar-right">
        <span className="navbar-chat-title" title={chatTitle || 'New conversation'}>
          {hasMessages ? chatTitle : 'New conversation'}
        </span>

        <button
          type="button"
          className="icon-btn navbar-theme-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        {hasMessages && (
          <button
            type="button"
            className="btn-clear"
            onClick={onClearChat}
            title="Clear current chat"
          >
            Clear
          </button>
        )}

        <button
          type="button"
          className="icon-btn mobile-newchat-btn"
          onClick={onNewChat}
          aria-label="New chat"
          title="New chat"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
