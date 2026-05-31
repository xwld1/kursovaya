import { Avatar } from "../Avatar";
import { ThemeToggle } from "../ThemeToggle";

export function TopBar({ profile, onProfileClick, theme, onThemeChange }) {
  if (!profile) return null;
  return (
    <header className="top-bar">
      <div>
        <p className="eyebrow">Курсач</p>
        <h2>Мессенджер</h2>
      </div>
      <div className="top-bar-actions">
        <ThemeToggle theme={theme} onChange={onThemeChange} />
        <button className="profile-chip" onClick={onProfileClick}>
          <Avatar item={profile} />
          <span>{profile.display_name}</span>
          <span className="online-dot" />
        </button>
      </div>
    </header>
  );
}
