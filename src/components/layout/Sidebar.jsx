import { useState } from "react";
import { Avatar } from "../Avatar";
import { ChatPreviewItem } from "./ChatPreviewItem";
import { StoriesRow } from "./StoriesRow";

export function Sidebar(props) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const {
    folders,
    stories,
    activeFolderId,
    activeSection,
    activeStoryId,
    chats,
    contacts,
    activeChatId,
    search,
    onSearch,
    onFolderChange,
    onSectionChange,
    onStoryChange,
    onViewStory,
    onCreateStory,
    onChatChange,
    onContactSelect,
    globalUserResults,
    onUserFromSearch,
    onToggleArchive,
    onTogglePin,
    onMoveChat,
    onCreateOpen,
    onFindUserOpen,
    onLogout
  } = props;
  const isContacts = activeSection === "contacts";

  function openSection(section) {
    onSectionChange(section);
    setIsMenuOpen(false);
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="menu-wrap">
          <button className="icon-button" onClick={() => setIsMenuOpen((value) => !value)} aria-label="Открыть меню">
            Меню
          </button>
          {isMenuOpen && (
            <div className="main-menu">
              <button onClick={() => openSection("profile")}>Мой профиль</button>
              <button onClick={() => openSection("chats")}>Все чаты</button>
              <button onClick={() => openSection("contacts")}>Контакты</button>
              <button onClick={() => openSection("archive")}>Архив</button>
              <button onClick={onLogout}>Выйти</button>
            </div>
          )}
        </div>
        <input
          className="search-input"
          placeholder={isContacts ? "Поиск контактов: имя, логин, телефон" : "Чаты и пользователи: имя, @логин, телефон"}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>
      <div className="section-tabs">
        <button className={activeSection === "chats" ? "active" : ""} onClick={() => onSectionChange("chats")}>Чаты</button>
        <button className={activeSection === "contacts" ? "active" : ""} onClick={() => onSectionChange("contacts")}>Контакты</button>
        <button className={activeSection === "archive" ? "active" : ""} onClick={() => onSectionChange("archive")}>Архив</button>
        <button className={activeSection === "profile" ? "active" : ""} onClick={() => onSectionChange("profile")}>Профиль</button>
      </div>
      {!isContacts && (
        <>
          <div className="folder-row">
            <button className={activeFolderId === "all" ? "active" : ""} onClick={() => onFolderChange("all")}>Все</button>
            {folders.map((folder) => (
              <button key={folder.id} className={String(folder.id) === String(activeFolderId) ? "active" : ""} onClick={() => onFolderChange(String(folder.id))}>
                {folder.name}
              </button>
            ))}
          </div>
          <StoriesRow stories={stories} activeStoryId={activeStoryId} onStoryChange={onStoryChange} onViewStory={onViewStory} onCreateStory={onCreateStory} />
        </>
      )}
      <div className="chat-list">
        {isContacts ? (
          contacts.length === 0 ? (
            <p className="list-empty">Контактов пока нет. Найдите пользователя по логину или телефону.</p>
          ) : (
            contacts.map((contact) => (
              <article className="chat-preview contact-preview" key={contact.id} onClick={() => onContactSelect(contact)}>
                <Avatar item={contact} />
                <div>
                  <div className="chat-preview-title">
                    <strong>{contact.display_name}</strong>
                  </div>
                  <p>@{contact.login} · {contact.phone || "без телефона"}</p>
                </div>
              </article>
            ))
          )
        ) : (
          <>
            {globalUserResults.length > 0 && (
              <div className="search-users-block">
                <p className="search-section-label">Пользователи</p>
                {globalUserResults.map((user) => (
                  <article className="chat-preview user-search-hit" key={`user-${user.id}`} onClick={() => onUserFromSearch(user)}>
                    <Avatar item={user} />
                    <div>
                      <strong>{user.display_name}</strong>
                      <p>@{user.login} · {user.phone || "без телефона"}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {globalUserResults.length > 0 && chats.length > 0 && <p className="search-section-label">Чаты</p>}
            {chats.map((chat) => (
              <ChatPreviewItem
                key={chat.id}
                chat={chat}
                folders={folders}
                active={chat.id === activeChatId}
                onSelect={() => onChatChange(chat.id)}
                onTogglePin={onTogglePin}
                onToggleArchive={onToggleArchive}
                onMove={onMoveChat}
              />
            ))}
          </>
        )}
      </div>
      <div className="create-chat-footer">
        {isContacts ? (
          <button className="primary-button" onClick={onFindUserOpen}>Найти пользователя</button>
        ) : (
          <button className="primary-button" onClick={onCreateOpen}>Создать чат</button>
        )}
      </div>
    </aside>
  );
}
