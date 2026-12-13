export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onDeleteChat,
  onNewChat,
  user,
  userInitials,
  onLogout,
  isOpen,
  onClose,
}) {
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'User';

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} aria-hidden="true" />}

      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`} aria-label="Chat sidebar">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <div className="leo-badge leo-badge-sm" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3l1.9 4.7L18.6 9.6l-4.7 1.9L12 16.2l-1.9-4.7L5.4 9.6l4.7-1.9L12 3z" />
              </svg>
            </div>
            <span>LEO AI</span>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <button type="button" className="new-chat-btn" onClick={onNewChat}>
          <span className="new-chat-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>New Chat</span>
          </span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="new-chat-edit-icon"
            aria-hidden="true"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>

        <div className="sidebar-section-label">Recent Chats</div>

        <nav className="chat-list" aria-label="Session chat history">
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`chat-list-row ${chat.id === activeChatId ? 'active' : ''}`}
            >
                <button
                  type="button"
                  onClick={() => onSelectChat(chat.id)}
                  className="chat-list-item"
                  title={chat.title}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <span className="chat-list-title">{chat.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteChat(chat.id)}
                  className="chat-delete-btn"
                  title="Delete conversation"
                  aria-label={`Delete ${chat.title}`}
                >
                  ×
                </button>
              </div>
          ))}
        </nav>

        <div className="sidebar-profile">
          <div className="profile-info">
            <div className="profile-avatar" aria-hidden="true">
              {userInitials}
            </div>
            <div className="profile-details">
              <div className="profile-name">{displayName}</div>
              <div className="profile-email" title={user?.email || ''}>
                {user?.email}
              </div>
            </div>
          </div>

          <button type="button" className="logout-box-btn" onClick={onLogout}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
