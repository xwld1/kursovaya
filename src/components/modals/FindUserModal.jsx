import { Avatar } from "../Avatar";

export function FindUserModal({ title, folders, query, results, folderId, onQueryChange, onFolderChange, onViewProfile, onAddContact, onCreate, onClose }) {
  return (
    <div className="modal-backdrop">
      <section className="modal-card">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Пользователи</p>
            <h3>{title}</h3>
          </div>
          <button onClick={onClose}>Закрыть</button>
        </div>
        <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Имя, @логин или телефон" autoFocus />
        <div className="folder-pick-row">
          <button className={folderId === "all" ? "active" : ""} onClick={() => onFolderChange("all")}>Без папки</button>
          {folders.map((folder) => (
            <button key={folder.id} className={String(folder.id) === String(folderId) ? "active" : ""} onClick={() => onFolderChange(String(folder.id))}>
              {folder.name}
            </button>
          ))}
        </div>
        <div className="user-result-list">
          {results.map((user) => (
            <div className="user-result-row" key={user.id}>
              <button type="button" className="user-result-main" onClick={() => onViewProfile(user)}>
                <Avatar item={user} />
                <span>
                  <strong>{user.display_name}</strong>
                  <small>@{user.login} · {user.phone || "без телефона"}</small>
                  {user.is_contact && <small className="contact-badge">В контактах</small>}
                </span>
              </button>
              <div className="user-result-actions">
                {!user.is_contact && (
                  <button type="button" onClick={() => onAddContact(user)}>В контакты</button>
                )}
                <button type="button" onClick={() => onCreate(user)}>Чат</button>
              </div>
            </div>
          ))}
          {query.length >= 2 && results.length === 0 && <p>Пользователи не найдены</p>}
        </div>
      </section>
    </div>
  );
}
