import { Avatar } from "../Avatar";

export function ProfilePage({ profile, editedProfile, onEdit, onSave, onUploadAvatar }) {
  if (!profile || !editedProfile) return null;

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await onUploadAvatar(file);
    } catch (error) {
      alert(error.message);
    }
    event.target.value = "";
  }

  return (
    <section className="profile-grid">
      <article className="panel profile-card profile-card-own">
        <label className="avatar-upload-btn" aria-label="Загрузить аватар">
          Загрузить аватар
          <input type="file" accept="image/*" hidden onChange={handleAvatarChange} />
        </label>
        <div className="profile-card-main">
          <Avatar item={profile} className="profile-avatar" />
          <h1>{profile.display_name}</h1>
          <p>@{profile.login}</p>
          <span className="status-pill">Онлайн</span>
          <blockquote>{profile.status_text}</blockquote>
        </div>
      </article>
      <article className="panel edit-card">
        <h3>Редактирование профиля</h3>
        <label>Имя<input value={editedProfile.display_name} onChange={(event) => onEdit({ ...editedProfile, display_name: event.target.value })} /></label>
        <label>Статус<input value={editedProfile.status_text} onChange={(event) => onEdit({ ...editedProfile, status_text: event.target.value })} /></label>
        <label>Инициалы<input value={editedProfile.avatar_initials} onChange={(event) => onEdit({ ...editedProfile, avatar_initials: event.target.value })} /></label>
        <button className="primary-button" onClick={onSave}>Сохранить</button>
      </article>
    </section>
  );
}
