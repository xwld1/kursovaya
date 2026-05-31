import { useState } from "react";
import { Avatar } from "../Avatar";

export function ChatPreviewItem({ chat, folders, active, onSelect, onTogglePin, onToggleArchive, onMove }) {
  const [moveOpen, setMoveOpen] = useState(false);

  return (
    <article className={`chat-preview ${active ? "active" : ""}`} onClick={onSelect}>
      <Avatar item={chat} />
      <div>
        <div className="chat-preview-title">
          <strong>{chat.title}</strong>
          {chat.pinned && <span className="pin-badge">Закреплен</span>}
        </div>
        <p>{chat.last_message}</p>
        {chat.folder && <small className="folder-tag">{chat.folder}</small>}
      </div>
      <div className="chat-preview-actions">
        {chat.unread > 0 && <span className="badge">{chat.unread}</span>}
        <button type="button" onClick={(event) => { event.stopPropagation(); onTogglePin(chat); }}>{chat.pinned ? "Откр." : "Закр."}</button>
        <div className="move-popover-wrap">
          <button type="button" onClick={(event) => { event.stopPropagation(); setMoveOpen((value) => !value); }}>Переместить</button>
          {moveOpen && (
            <div className="move-popover" onClick={(event) => event.stopPropagation()}>
              <button type="button" onClick={() => { onMove(chat, null); setMoveOpen(false); }}>Без папки</button>
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  className={chat.folder_id === folder.id ? "active" : ""}
                  onClick={() => { onMove(chat, folder.id); setMoveOpen(false); }}
                >
                  {folder.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={(event) => { event.stopPropagation(); onToggleArchive(chat); }}>{chat.archived ? "Вернуть" : "Архив"}</button>
      </div>
    </article>
  );
}
