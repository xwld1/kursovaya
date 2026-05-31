import { useEffect, useState } from "react";
import { ROLE_LABELS } from "../../constants";
import { canEditParticipantRole, roleOptionsForEditor } from "../../utils/chatPermissions";
import { Avatar } from "../Avatar";

export function ChatDetails({ activeChat, profile, onSaveGroup, onOpenProfile, onUpdateMemberRole }) {
  const [draft, setDraft] = useState(activeChat);
  const [roleError, setRoleError] = useState("");

  useEffect(() => setDraft(activeChat), [activeChat]);

  async function changeRole(participant, role) {
    setRoleError("");
    try {
      await onUpdateMemberRole(activeChat.id, participant.id, role);
    } catch (error) {
      setRoleError(error.message);
    }
  }

  if (activeChat.type === "private") {
    return (
      <article className="panel">
        <h3>Личный чат</h3>
        <p>Переписка между двумя пользователями социальной сети.</p>
        {activeChat.companion && (
          <button type="button" className="contact-card contact-card-clickable" onClick={() => onOpenProfile(activeChat.companion)}>
            <Avatar item={activeChat.companion} />
            <div>
              <strong>{activeChat.companion.display_name}</strong>
              <span>@{activeChat.companion.login}</span>
              <small>{activeChat.companion.status_text}</small>
              <small className="contact-open-hint">Открыть профиль</small>
            </div>
          </button>
        )}
      </article>
    );
  }

  return (
    <article className="panel">
      <h3>{activeChat.type === "simple" ? "Простой групповой чат" : "Сложный групповой чат"}</h3>
      <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} aria-label="Название чата" />
      <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} aria-label="Описание чата" />
      <input value={draft.avatar_initials} onChange={(event) => setDraft({ ...draft, avatar_initials: event.target.value })} aria-label="Инициалы чата" />
      <button onClick={() => onSaveGroup(draft)}>Сохранить чат</button>
      <p className="roles-hint">
        {activeChat.type === "simple"
          ? "Каждому участнику доступен функционал модератора."
          : "Администратор управляет модераторами, модераторы управляют участниками."}
      </p>
      {roleError && <p className="form-error">{roleError}</p>}
      <div className="role-list">
        {activeChat.participants.map((participant) => {
          const editable = canEditParticipantRole(activeChat, profile, participant);
          const isSelf = profile?.id === participant.id;
          const roleLabel = participant.role_label || ROLE_LABELS[participant.role] || "Участник";
          const options = roleOptionsForEditor(activeChat.my_role, participant);

          return (
            <div className="role-list-row" key={participant.id}>
              <button type="button" className="role-user-link" onClick={() => onOpenProfile(participant)}>
                @{participant.login}
                {isSelf && <small> (вы)</small>}
              </button>
              {editable && options.length > 0 ? (
                <select
                  value={participant.role || "member"}
                  onChange={(event) => changeRole(participant, event.target.value)}
                  aria-label={`Роль @${participant.login}`}
                >
                  {options.map((role) => (
                    <option key={role.value} value={role.value}>{role.label}</option>
                  ))}
                </select>
              ) : (
                <strong>{roleLabel}</strong>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}
