import { Avatar } from "../Avatar";

export function UserProfileView({ user, onClose, onAddContact, onRemoveContact, onWriteMessage }) {
  return (
    <section className="profile-grid user-profile-view">
      <article className="panel profile-card profile-card-with-back">
        <button className="profile-back" type="button" onClick={onClose} aria-label="Назад">
          ← Назад
        </button>
        <div className="profile-card-main">
          <Avatar item={user} className="profile-avatar" />
          <h1>{user.display_name}</h1>
          <p>@{user.login}</p>
          {user.phone && <p className="profile-phone">{user.phone}</p>}
          <span className="status-pill">{user.online ? "Онлайн" : "Не в сети"}</span>
          <blockquote>{user.status_text || "Статус не указан"}</blockquote>
          <div className="profile-actions">
            {user.is_contact ? (
              <>
                <span className="contact-badge-inline">В ваших контактах</span>
                <button className="primary-button" type="button" onClick={onWriteMessage}>Написать</button>
                <button type="button" onClick={onRemoveContact}>Удалить из контактов</button>
              </>
            ) : (
              <>
                <button className="primary-button" type="button" onClick={onAddContact}>Добавить в контакты</button>
                <button type="button" onClick={onWriteMessage}>Написать</button>
              </>
            )}
          </div>
        </div>
      </article>
    </section>
  );
}
