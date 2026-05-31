import { useState } from "react";
import { api } from "../../api";
import { INVITE_ROLE_OPTIONS } from "../../constants";
import { Avatar } from "../Avatar";

export function CreateChatModal({ folders, contacts, folderId, onFolderChange, onViewProfile, onAddContact, onCreateDirect, onCreateGroup, onClose }) {
  const [mode, setMode] = useState("direct");
  const [groupKind, setGroupKind] = useState("simple");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupInitials, setGroupInitials] = useState("ГЧ");
  const [directQuery, setDirectQuery] = useState("");
  const [directResults, setDirectResults] = useState([]);
  const [members, setMembers] = useState([]);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [addTab, setAddTab] = useState("contacts");
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [createError, setCreateError] = useState("");

  async function runDirectSearch(query) {
    setDirectQuery(query);
    if (query.trim().length < 2) {
      setDirectResults([]);
      return;
    }
    const results = await api.searchUsers(query, false);
    setDirectResults(results);
  }

  async function runMemberSearch(query) {
    setMemberQuery(query);
    if (query.trim().length < 2) {
      setMemberResults([]);
      return;
    }
    const results = await api.searchUsers(query, false);
    setMemberResults(results);
  }

  function addMember(user, role = "member") {
    if (members.some((item) => item.user.id === user.id)) return;
    setMembers((items) => [...items, { user, role }]);
  }

  function removeMember(userId) {
    setMembers((items) => items.filter((item) => item.user.id !== userId));
  }

  function updateMemberRole(userId, role) {
    setMembers((items) => items.map((item) => (item.user.id === userId ? { ...item, role } : item)));
  }

  async function submitGroup() {
    setCreateError("");
    if (!groupTitle.trim()) {
      setCreateError("Введите название группы");
      return;
    }
    if (members.length === 0) {
      setCreateError("Добавьте хотя бы одного участника");
      return;
    }
    try {
      await onCreateGroup({
        kind: groupKind,
        title: groupTitle.trim(),
        description: groupDescription.trim(),
        avatar_initials: groupInitials.trim() || "ГЧ",
        folder_id: folderId === "all" ? null : Number(folderId),
        members: members.map((item) => ({ user_id: item.user.id, role: groupKind === "complex" ? item.role : "member" }))
      });
    } catch (error) {
      setCreateError(error.message);
    }
  }

  return (
    <div className="modal-backdrop">
      <section className="modal-card modal-card-wide">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Новый чат</p>
            <h3>Создать чат</h3>
          </div>
          <button type="button" onClick={onClose}>Закрыть</button>
        </div>
        <div className="create-mode-tabs">
          <button type="button" className={mode === "direct" ? "active" : ""} onClick={() => setMode("direct")}>Личный</button>
          <button type="button" className={mode === "group" ? "active" : ""} onClick={() => setMode("group")}>Группа</button>
        </div>
        <div className="folder-pick-row">
          <span className="folder-pick-label">Папка:</span>
          <button type="button" className={folderId === "all" ? "active" : ""} onClick={() => onFolderChange("all")}>Без папки</button>
          {folders.map((folder) => (
            <button key={folder.id} type="button" className={String(folder.id) === String(folderId) ? "active" : ""} onClick={() => onFolderChange(String(folder.id))}>
              {folder.name}
            </button>
          ))}
        </div>
        {mode === "direct" ? (
          <>
            <input value={directQuery} onChange={(event) => runDirectSearch(event.target.value)} placeholder="Поиск: @логин, телефон, имя" autoFocus />
            <div className="user-result-list">
              {directResults.map((user) => (
                <div className="user-result-row" key={user.id}>
                  <button type="button" className="user-result-main" onClick={() => onViewProfile(user)}>
                    <Avatar item={user} />
                    <span>
                      <strong>{user.display_name}</strong>
                      <small>@{user.login} · {user.phone || "без телефона"}</small>
                    </span>
                  </button>
                  <div className="user-result-actions">
                    {!user.is_contact && <button type="button" onClick={() => onAddContact(user)}>В контакты</button>}
                    <button type="button" onClick={() => onCreateDirect(user)}>Создать чат</button>
                  </div>
                </div>
              ))}
              {directQuery.length >= 2 && directResults.length === 0 && <p>Пользователи не найдены</p>}
            </div>
          </>
        ) : (
          <div className="group-create-form">
            <div className="group-kind-row">
              <button type="button" className={groupKind === "simple" ? "active" : ""} onClick={() => setGroupKind("simple")}>Простой</button>
              <button type="button" className={groupKind === "complex" ? "active" : ""} onClick={() => setGroupKind("complex")}>Сложный</button>
            </div>
            <p className="group-kind-hint">
              {groupKind === "simple"
                ? "В простом чате у всех участников одинаковые права модерации."
                : "Вы — администратор. Назначайте модераторов и участников по @логину."}
            </p>
            <label>Название<input value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} placeholder="Название группы" /></label>
            <label>Описание<textarea value={groupDescription} onChange={(event) => setGroupDescription(event.target.value)} placeholder="Описание (необязательно)" rows={2} /></label>
            <label>Инициалы<input value={groupInitials} onChange={(event) => setGroupInitials(event.target.value)} maxLength={4} /></label>
            <div className="group-members-block">
              <div className="group-members-header">
                <h4>Участники ({members.length})</h4>
                <button type="button" className="primary-button" onClick={() => setShowAddMembers((value) => !value)}>
                  {showAddMembers ? "Скрыть" : "Добавить участников"}
                </button>
              </div>
              {members.length > 0 && (
                <div className="selected-members-list">
                  {members.map((item) => (
                    <div className="selected-member-row" key={item.user.id}>
                      <Avatar item={item.user} />
                      <span className="member-identity">
                        <strong>@{item.user.login}</strong>
                        <small>{item.user.display_name}</small>
                      </span>
                      {groupKind === "complex" ? (
                        <select value={item.role} onChange={(event) => updateMemberRole(item.user.id, event.target.value)} aria-label={`Роль @${item.user.login}`}>
                          {INVITE_ROLE_OPTIONS.map((role) => (
                            <option key={role.value} value={role.value}>{role.label}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="role-label">Участник</span>
                      )}
                      <button type="button" onClick={() => removeMember(item.user.id)}>Убрать</button>
                    </div>
                  ))}
                </div>
              )}
              {showAddMembers && (
                <div className="add-members-panel">
                  <div className="add-members-tabs">
                    <button type="button" className={addTab === "contacts" ? "active" : ""} onClick={() => setAddTab("contacts")}>Контакты</button>
                    <button type="button" className={addTab === "search" ? "active" : ""} onClick={() => setAddTab("search")}>По логину / телефону</button>
                  </div>
                  {addTab === "contacts" ? (
                    <div className="add-members-list">
                      {contacts.length === 0 && <p>Контактов нет — воспользуйтесь поиском</p>}
                      {contacts.map((contact) => (
                        <div className="add-member-row" key={contact.id}>
                          <Avatar item={contact} />
                          <span>@{contact.login}</span>
                          <button type="button" disabled={members.some((item) => item.user.id === contact.id)} onClick={() => addMember(contact)}>
                            {members.some((item) => item.user.id === contact.id) ? "Добавлен" : "Добавить"}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <input value={memberQuery} onChange={(event) => runMemberSearch(event.target.value)} placeholder="@логин или телефон" />
                      <div className="add-members-list">
                        {memberResults.map((user) => (
                          <div className="add-member-row" key={user.id}>
                            <Avatar item={user} />
                            <span><strong>{user.display_name}</strong> @{user.login}</span>
                            <button type="button" disabled={members.some((item) => item.user.id === user.id)} onClick={() => addMember(user)}>
                              {members.some((item) => item.user.id === user.id) ? "Добавлен" : "Добавить"}
                            </button>
                          </div>
                        ))}
                        {memberQuery.length >= 2 && memberResults.length === 0 && <p>Не найдено</p>}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
            {createError && <p className="form-error">{createError}</p>}
            <button type="button" className="primary-button" onClick={submitGroup}>Создать группу</button>
          </div>
        )}
      </section>
    </div>
  );
}
