import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "../../api";
import { canDeleteChatForAll } from "../../utils/chatPermissions";
import { readDetailsPanelOpen, saveDetailsPanelOpen } from "../../utils/detailsPanel";
import { formatMessageDateTime, isMineMessage } from "../../utils/messages";
import { Avatar } from "../Avatar";
import { MessageReactions } from "../MessageReactions";
import { ChatDetails } from "./ChatDetails";

export function ChatWorkspace(props) {
  const {
    activeChat,
    profile,
    messages,
    draft,
    folderDraft,
    activeFolderId,
    folders,
    onDraftChange,
    onSend,
    onEditMessage,
    onDeleteMessage,
    onSetReaction,
    onFolderDraftChange,
    onRenameFolder,
    onSaveGroup,
    onDeleteChat,
    onMoveToFolder,
    onOpenProfile,
    onUpdateMemberRole,
    onSendImage,
    isMobile,
    onBackFromChat
  } = props;
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const [deleteMenuId, setDeleteMenuId] = useState(null);
  const [detailsOpen, setDetailsOpenState] = useState(() => readDetailsPanelOpen(!isMobile));
  const imageInputRef = useRef(null);
  const messageListRef = useRef(null);

  function setDetailsOpen(value) {
    setDetailsOpenState((prev) => {
      const next = typeof value === "function" ? value(prev) : value;
      saveDetailsPanelOpen(next);
      return next;
    });
  }

  useEffect(() => {
    if (!activeChat) return;
    const scrollMessages = () => {
      if (messageListRef.current) {
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    };
    scrollMessages();
    const timer = setTimeout(scrollMessages, 80);
    return () => clearTimeout(timer);
  }, [activeChat?.id, messages.length]);

  if (!activeChat) return <div className="empty-state">Выберите чат</div>;

  function startEdit(message) {
    setEditingId(message.id);
    setEditDraft(message.text);
    setDeleteMenuId(null);
  }

  async function submitEdit(messageId) {
    await onEditMessage(messageId, editDraft);
    setEditingId(null);
    setEditDraft("");
  }

  async function chooseDelete(messageId, scope) {
    await onDeleteMessage(messageId, scope);
    setDeleteMenuId(null);
  }

  async function handleImagePick(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await onSendImage(file, draft);
      onDraftChange("");
    } catch (error) {
      alert(error.message);
    }
    event.target.value = "";
  }

  return (
    <div className={`chat-layout ${detailsOpen ? "" : "chat-layout--settings-collapsed"}`}>
      <section className="chat-panel">
        <div className="chat-header">
          {isMobile && (
            <button type="button" className="chat-back-btn" onClick={onBackFromChat}>К чатам</button>
          )}
          <Avatar item={activeChat} />
          <div>
            <h2>{activeChat.title}</h2>
            <p>{activeChat.subtitle}</p>
          </div>
          <div className="chat-header-actions">
            <button onClick={() => onDeleteChat("self")}>Удалить чат для меня</button>
            {canDeleteChatForAll(activeChat) && (
              <button onClick={() => onDeleteChat("all")}>Удалить чат для всех</button>
            )}
          </div>
        </div>
        <div className="message-list" ref={messageListRef}>
          {messages.map((message) => {
            const mine = isMineMessage(message, profile?.id);
            return (
              <div className={`message ${mine ? "mine" : ""}`} key={message.id}>
                <strong>{message.author}</strong>
                {editingId === message.id ? (
                  <div className="message-edit">
                    <input value={editDraft} onChange={(event) => setEditDraft(event.target.value)} autoFocus />
                    <div>
                      <button onClick={() => submitEdit(message.id)}>Сохранить</button>
                      <button onClick={() => setEditingId(null)}>Отмена</button>
                    </div>
                  </div>
                ) : (
                  <>
                    {message.image_url && (
                      <a href={mediaUrl(message.image_url)} target="_blank" rel="noreferrer">
                        <img src={mediaUrl(message.image_url)} alt="Фото" className="message-image" />
                      </a>
                    )}
                    {message.text && <p>{message.text}</p>}
                  </>
                )}
                <footer>
                  <span>{formatMessageDateTime(message.created_at)}</span>
                  {message.edited_at && <span>изменено</span>}
                  {message.read && <span className="read-status">Прочитано</span>}
                </footer>
                {!message.deleted_for_everyone && (
                  <MessageReactions message={message} onSetReaction={onSetReaction} />
                )}
                {mine && !message.deleted_for_everyone && (
                  <div className="message-actions">
                    <button onClick={() => startEdit(message)}>Редактировать</button>
                    <div className="delete-popover-wrap">
                      <button onClick={() => setDeleteMenuId(deleteMenuId === message.id ? null : message.id)}>Удалить</button>
                      {deleteMenuId === message.id && (
                        <div className="delete-popover">
                          <button onClick={() => chooseDelete(message.id, "self")}>Удалить у себя</button>
                          <button onClick={() => chooseDelete(message.id, "all")}>Удалить у всех</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="composer">
          <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={handleImagePick} />
          <button type="button" className="composer-photo-btn" onClick={() => imageInputRef.current?.click()}>Фото</button>
          <input value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder="Написать сообщение..." onKeyDown={(event) => event.key === "Enter" && onSend()} />
          <button className="primary-button" onClick={onSend}>Отправить</button>
        </div>
      </section>

      <aside className={`details-panel ${detailsOpen ? "details-panel--expanded" : ""}`}>
        <button
          type="button"
          className="details-panel-toggle"
          onClick={() => setDetailsOpen((value) => !value)}
          aria-expanded={detailsOpen}
        >
          <span>Настройки чата</span>
          <span className={`details-panel-arrow ${detailsOpen ? "open" : ""}`} aria-hidden>▼</span>
        </button>
        <div className="details-panel-body">
          <ChatDetails
            activeChat={activeChat}
            profile={profile}
            onSaveGroup={onSaveGroup}
            onOpenProfile={onOpenProfile}
            onUpdateMemberRole={onUpdateMemberRole}
          />
          <article className="panel">
            <h3>Папка чатов</h3>
            <p>Добавить текущий чат в подгруппу:</p>
            <div className="folder-action-row">
              <button type="button" className={!activeChat.folder_id ? "active" : ""} onClick={() => onMoveToFolder(null)}>Без папки</button>
              {folders.map((folder) => (
                <button key={folder.id} type="button" className={activeChat.folder_id === folder.id ? "active" : ""} onClick={() => onMoveToFolder(folder.id)}>{folder.name}</button>
              ))}
            </div>
            <p>Переименование доступно для выбранной папки.</p>
            <input value={folderDraft} disabled={activeFolderId === "all"} onChange={(event) => onFolderDraftChange(event.target.value)} />
            <button disabled={activeFolderId === "all"} onClick={onRenameFolder}>Переименовать папку</button>
          </article>
        </div>
      </aside>
    </div>
  );
}
