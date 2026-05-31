import { useEffect, useMemo, useRef, useState } from "react";
import { api, clearToken, getToken, setToken } from "./api";
import { AuthScreen } from "./components/auth/AuthScreen";
import { ChatWorkspace } from "./components/chat/ChatWorkspace";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { CreateChatModal } from "./components/modals/CreateChatModal";
import { FindUserModal } from "./components/modals/FindUserModal";
import { ProfilePage } from "./components/profile/ProfilePage";
import { UserProfileView } from "./components/profile/UserProfileView";
import { CreateStoryModal } from "./components/stories/CreateStoryModal";
import { StoryViewer } from "./components/stories/StoryViewer";
import { createChatSocket, createUserSocket } from "./socket";
import { applyReactionPatch, normalizeMessageForViewer } from "./utils/messages";
import {
  applyOnlineSnapshotToChats,
  applyOnlineToUser,
  patchChatsOnline,
  patchUsersOnline
} from "./utils/presence";
import { mapStory } from "./utils/stories";
import { applyTheme, getStoredTheme, saveTheme } from "./utils/theme";

export function App() {
  const [token, setAuthToken] = useState(getToken());
  const [theme, setTheme] = useState(getStoredTheme);
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [profile, setProfile] = useState(null);
  const [editedProfile, setEditedProfile] = useState(null);
  const [folders, setFolders] = useState([]);
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeSection, setActiveSection] = useState("chats");
  const [activeFolderId, setActiveFolderId] = useState("all");
  const [activeChatId, setActiveChatId] = useState(null);
  const [stories, setStories] = useState([]);
  const [activeStoryId, setActiveStoryId] = useState(null);
  const [isStoryCreateOpen, setIsStoryCreateOpen] = useState(false);
  const [viewingStory, setViewingStory] = useState(null);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  const [draft, setDraft] = useState("");
  const [folderDraft, setFolderDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState([]);
  const [createFolderId, setCreateFolderId] = useState("all");
  const [contacts, setContacts] = useState([]);
  const [contactSearch, setContactSearch] = useState("");
  const [viewedUser, setViewedUser] = useState(null);
  const [isFindUserOpen, setIsFindUserOpen] = useState(false);
  const [globalUserResults, setGlobalUserResults] = useState([]);
  const socketRef = useRef(null);
  const userSocketRef = useRef(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const onResize = () => setIsMobile(media.matches);
    media.addEventListener("change", onResize);
    return () => media.removeEventListener("change", onResize);
  }, []);

  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);

  function handleThemeChange(nextTheme) {
    setTheme(nextTheme);
  }

  const activeChat = useMemo(() => {
    if (activeChatId != null) {
      return chats.find((chat) => chat.id === activeChatId) ?? null;
    }
    if (isMobile) return null;
    return chats[0] ?? null;
  }, [chats, activeChatId, isMobile]);
  const showMobileChat = isMobile && Boolean(activeChat) && (activeSection === "chats" || activeSection === "archive");

  const visibleChats = useMemo(() => {
    return chats
      .filter((chat) => (activeSection === "archive" ? chat.archived : !chat.archived))
      .filter((chat) => activeFolderId === "all" || chat.folder_id === Number(activeFolderId))
      .filter((chat) => {
        const query = chatSearch.trim().toLowerCase();
        if (!query) return true;
        return (
          chat.title.toLowerCase().includes(query) ||
          chat.companion?.login?.toLowerCase().includes(query) ||
          chat.companion?.phone?.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (a.pin_order || 999) - (b.pin_order || 999));
  }, [activeFolderId, activeSection, chatSearch, chats]);

  useEffect(() => {
    if (!token) return;
    loadInitialData();
  }, [token]);

  useEffect(() => {
    if (!token) return;

    userSocketRef.current?.close();
    const userSocket = createUserSocket();
    userSocketRef.current = userSocket;
    userSocket.onmessage = (event) => handleUserSocketEvent(JSON.parse(event.data));

    return () => userSocket.close();
  }, [token]);

  useEffect(() => {
    if (!token || activeSection !== "contacts") return;
    const query = contactSearch.trim();
    const timer = setTimeout(() => {
      if (query.length < 2) {
        api.contacts().then(setContacts).catch(() => {});
        return;
      }
      api.searchUsers(query, true).then(setContacts).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [contactSearch, activeSection, token]);

  useEffect(() => {
    if (!token || activeSection === "contacts") {
      setGlobalUserResults([]);
      return;
    }
    const query = chatSearch.trim();
    if (query.length < 2) {
      setGlobalUserResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api.searchUsers(query, false).then(setGlobalUserResults).catch(() => setGlobalUserResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [chatSearch, activeSection, token]);

  useEffect(() => {
    if (!activeChat?.id || !token) return;
    loadMessages(activeChat.id);

    socketRef.current?.close();
    const socket = createChatSocket(activeChat.id);
    socketRef.current = socket;
    socket.onmessage = (event) => handleSocketEvent(JSON.parse(event.data));

    return () => socket.close();
  }, [activeChat?.id, token]);

  async function loadInitialData() {
    setIsLoading(true);
    try {
      const [me, chatData, contactList, storyList] = await Promise.all([api.me(), api.chats(), api.contacts(), api.stories()]);
      setProfile(me);
      setEditedProfile(me);
      setFolders(chatData.folders);
      setChats(chatData.chats);
      setContacts(contactList);
      const mappedStories = storyList.map(mapStory);
      setStories(mappedStories);
      setActiveStoryId((current) => current ?? mappedStories[0]?.id ?? null);
      const mobile = window.matchMedia("(max-width: 760px)").matches;
      setActiveChatId((current) => current ?? (mobile ? null : chatData.chats[0]?.id ?? null));
      setAuthError("");
    } catch (error) {
      clearToken();
      setAuthToken(null);
      setAuthError(error.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshChats() {
    const chatData = await api.chats();
    setFolders(chatData.folders);
    setChats(chatData.chats);
  }

  async function loadMessages(chatId) {
    const data = await api.messages(chatId);
    setMessages(data.map((message) => normalizeMessageForViewer(message, profile?.id)));
    const last = data.at(-1);
    if (last) api.markRead(chatId, last.id).catch(() => {});
  }

  async function handleAuth(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");

    let payload;
    if (authMode === "login") {
      const loginMethod = form.get("login_method") || "login";
      payload = { password };
      if (loginMethod === "phone") {
        payload.phone = String(form.get("phone") || "").trim();
      } else {
        payload.login = String(form.get("login") || "").trim();
      }
    } else {
      payload = {
        login: String(form.get("login") || "").trim(),
        password,
        phone: String(form.get("phone") || "").trim(),
        display_name: form.get("display_name") || undefined
      };
    }

    try {
      const response = authMode === "login" ? await api.login(payload) : await api.register(payload);
      setToken(response.access_token);
      setAuthToken(response.access_token);
    } catch (error) {
      setAuthError(error.message);
    }
  }

  function handleLogout() {
    socketRef.current?.close();
    userSocketRef.current?.close();
    clearToken();
    setAuthToken(null);
    setProfile(null);
    setChats([]);
    setMessages([]);
  }

  function handleUserSocketEvent(event) {
    if (event.type === "presence_snapshot") {
      const onlineIds = new Set(event.payload.online_ids || []);
      setChats((items) => applyOnlineSnapshotToChats(items, onlineIds));
      setContacts((items) => items.map((item) => applyOnlineToUser(item, onlineIds)));
      setViewedUser((user) => applyOnlineToUser(user, onlineIds));
      setUserResults((items) => items.map((item) => applyOnlineToUser(item, onlineIds)));
      setGlobalUserResults((items) => items.map((item) => applyOnlineToUser(item, onlineIds)));
      return;
    }

    if (event.type === "presence") {
      const { user_id: userId, online } = event.payload;
      setChats((items) => patchChatsOnline(items, userId, online));
      setContacts((items) => patchUsersOnline(items, userId, online));
      setViewedUser((user) => (user?.id === userId ? { ...user, online } : user));
      setUserResults((items) => patchUsersOnline(items, userId, online));
      setGlobalUserResults((items) => patchUsersOnline(items, userId, online));
      return;
    }

    if (event.type === "chat_activity") {
      refreshChats().catch(() => {});
    }
  }

  function handleSocketEvent(event) {
    if (event.type === "message_created") {
      const created = normalizeMessageForViewer(event.payload, profile?.id);
      setMessages((items) => (items.some((message) => message.id === created.id) ? items : [...items, created]));
      refreshChats().catch(() => {});
    }
    if (event.type === "message_updated") {
      setMessages((items) =>
        items.map((message) =>
          message.id === event.payload.id ? normalizeMessageForViewer(event.payload, profile?.id, message) : message
        )
      );
      refreshChats().catch(() => {});
    }
    if (event.type === "message_reactions_updated") {
      setMessages((items) =>
        items.map((message) =>
          message.id === event.payload.message_id ? applyReactionPatch(message, event.payload, profile?.id) : message
        )
      );
    }
    if (event.type === "message_hidden") {
      if (event.payload.user_id === profile?.id) {
        setMessages((items) => items.filter((message) => message.id !== event.payload.message_id));
      }
    }
  }

  async function sendImage(file, caption = "") {
    if (!file || !activeChat) return;
    const created = normalizeMessageForViewer(await api.sendImageMessage(activeChat.id, file, caption.trim()), profile?.id);
    setMessages((items) => (items.some((message) => message.id === created.id) ? items : [...items, created]));
    refreshChats().catch(() => {});
  }

  async function uploadAvatar(file) {
    const updated = await api.uploadAvatar(file);
    setProfile(updated);
    setEditedProfile(updated);
  }

  async function createStory(file, title) {
    const created = await api.createStory(file, title);
    const mapped = mapStory(created, stories.length);
    setStories((items) => [mapped, ...items]);
    setActiveStoryId(mapped.id);
    setIsStoryCreateOpen(false);
  }

  async function sendMessage() {
    const text = draft.trim();
    if (!text || !activeChat) return;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: "send_message", payload: { text } }));
    } else {
      const created = normalizeMessageForViewer(await api.sendMessage(activeChat.id, { text }), profile?.id);
      setMessages((items) => [...items, created]);
      refreshChats().catch(() => {});
    }
    setDraft("");
  }

  async function editMessage(messageId, text) {
    if (!activeChat || !text.trim()) return;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: "edit_message", payload: { message_id: messageId, text: text.trim() } }));
    } else {
      const updated = normalizeMessageForViewer(await api.editMessage(activeChat.id, messageId, { text: text.trim() }), profile?.id);
      setMessages((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    }
  }

  async function deleteMessage(messageId, scope) {
    if (!activeChat) return;
    const type = scope === "all" ? "delete_for_all" : "delete_for_self";
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type, payload: { message_id: messageId } }));
    } else if (scope === "all") {
      const updated = normalizeMessageForViewer(await api.deleteMessageAll(activeChat.id, messageId), profile?.id);
      setMessages((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    } else {
      await api.deleteMessageSelf(activeChat.id, messageId);
      setMessages((items) => items.filter((item) => item.id !== messageId));
    }
  }

  async function setMessageReaction(messageId, reaction) {
    if (!activeChat) return;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: "set_reaction", payload: { message_id: messageId, reaction } }));
    } else {
      const updated = normalizeMessageForViewer(await api.setReaction(activeChat.id, messageId, reaction), profile?.id);
      setMessages((items) => items.map((message) => (message.id === updated.id ? updated : message)));
    }
  }

  async function updateChatState(chat, patch) {
    const updated = await api.updateChatState(chat.id, patch);
    setChats((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }

  async function moveChatToFolder(chat, folderId) {
    const patch = folderId == null ? { clear_folder: true } : { folder_id: folderId };
    await updateChatState(chat, patch);
  }

  async function createGroupChat(payload) {
    const created = await api.createGroupChat(payload);
    await refreshChats();
    setActiveChatId(created.id);
    setIsCreateOpen(false);
    setActiveSection("chats");
  }

  async function deleteChat(scope) {
    if (!activeChat) return;
    if (scope === "all") {
      await api.deleteChatAll(activeChat.id);
    } else {
      await api.deleteChatSelf(activeChat.id);
    }
    socketRef.current?.close();
    const nextChats = chats.filter((chat) => chat.id !== activeChat.id);
    setChats(nextChats);
    setMessages([]);
    setActiveChatId(nextChats[0]?.id || null);
    refreshChats().catch(() => {});
  }

  async function searchUsers(query = userSearch) {
    setUserSearch(query);
    if (query.trim().length < 2) {
      setUserResults([]);
      return;
    }
    const results = await api.searchUsers(query, false);
    setUserResults(results);
  }

  async function openUserProfile(userOrId) {
    const userId = typeof userOrId === "number" ? userOrId : userOrId.id;
    const data = await api.userProfile(userId);
    setViewedUser(data);
    setActiveSection("contacts");
  }

  async function addToContacts(user) {
    const added = await api.addContact(user.id);
    setContacts((items) => {
      if (items.some((item) => item.id === added.id)) {
        return items.map((item) => (item.id === added.id ? added : item));
      }
      return [...items, added].sort((a, b) => a.display_name.localeCompare(b.display_name, "ru"));
    });
    setUserResults((items) => items.map((item) => (item.id === added.id ? added : item)));
    if (viewedUser?.id === added.id) setViewedUser(added);
  }

  async function removeFromContacts(userId) {
    await api.removeContact(userId);
    setContacts((items) => items.filter((item) => item.id !== userId));
    setUserResults((items) => items.map((item) => (item.id === userId ? { ...item, is_contact: false } : item)));
    if (viewedUser?.id === userId) setViewedUser({ ...viewedUser, is_contact: false });
  }

  async function createChatWithUser(user) {
    const created = await api.createDirectChat({
      user_id: user.id,
      folder_id: createFolderId === "all" ? null : Number(createFolderId)
    });
    await refreshChats();
    setActiveChatId(created.id);
    setIsCreateOpen(false);
    setIsFindUserOpen(false);
    setUserSearch("");
    setUserResults([]);
    setViewedUser(null);
    setActiveSection("chats");
  }

  async function saveProfile() {
    const updated = await api.updateProfile(editedProfile);
    setProfile(updated);
    setEditedProfile(updated);
  }

  async function renameActiveFolder() {
    if (activeFolderId === "all" || !folderDraft.trim()) return;
    const updated = await api.renameFolder(activeFolderId, { name: folderDraft.trim() });
    setFolders((items) => items.map((folder) => (folder.id === updated.id ? updated : folder)));
    refreshChats().catch(() => {});
  }

  async function saveGroupInfo(data) {
    const updated = await api.updateGroup(activeChat.id, data);
    setChats((items) => items.map((chat) => (chat.id === updated.id ? updated : chat)));
  }

  async function updateMemberRole(chatId, userId, role) {
    const updated = await api.updateMemberRole(chatId, userId, { role });
    setChats((items) => items.map((chat) => (chat.id === updated.id ? updated : chat)));
  }

  if (!token) {
    return <AuthScreen authMode={authMode} authError={authError} onModeChange={setAuthMode} onSubmit={handleAuth} theme={theme} onThemeChange={handleThemeChange} />;
  }

  return (
    <div className={`app-shell ${showMobileChat ? "app-shell--mobile-chat" : ""}`}>
      <Sidebar
        folders={folders}
        stories={stories}
        activeFolderId={activeFolderId}
        activeSection={activeSection}
        activeStoryId={activeStoryId}
        chats={visibleChats}
        contacts={contacts}
        activeChatId={activeChat?.id}
        search={activeSection === "contacts" ? contactSearch : chatSearch}
        onSearch={activeSection === "contacts" ? setContactSearch : setChatSearch}
        onFolderChange={(folderId) => {
          setActiveFolderId(folderId);
          const folder = folders.find((item) => item.id === Number(folderId));
          setFolderDraft(folder?.name || "");
        }}
        onSectionChange={(section) => {
          setActiveSection(section);
          if (section !== "contacts") setViewedUser(null);
        }}
        onStoryChange={setActiveStoryId}
        onViewStory={(story) => {
          setActiveStoryId(story.id);
          setViewingStory(story);
        }}
        onCreateStory={() => setIsStoryCreateOpen(true)}
        onChatChange={(chatId) => {
          setViewedUser(null);
          setActiveChatId(chatId);
          setActiveSection("chats");
        }}
        onContactSelect={openUserProfile}
        globalUserResults={globalUserResults}
        onUserFromSearch={openUserProfile}
        onToggleArchive={(chat) => updateChatState(chat, { archived: !chat.archived })}
        onTogglePin={(chat) => updateChatState(chat, { pinned: !chat.pinned })}
        onMoveChat={moveChatToFolder}
        onCreateOpen={() => setIsCreateOpen(true)}
        onFindUserOpen={() => setIsFindUserOpen(true)}
        onLogout={handleLogout}
      />

      <main className="content">
        <TopBar profile={profile} onProfileClick={() => setActiveSection("profile")} theme={theme} onThemeChange={handleThemeChange} />
        {isLoading ? (
          <div className="empty-state">Загрузка данных...</div>
        ) : viewedUser ? (
          <UserProfileView
            user={viewedUser}
            onClose={() => setViewedUser(null)}
            onAddContact={() => addToContacts(viewedUser)}
            onRemoveContact={() => removeFromContacts(viewedUser.id)}
            onWriteMessage={() => createChatWithUser(viewedUser)}
          />
        ) : activeSection === "profile" ? (
          <ProfilePage profile={profile} editedProfile={editedProfile} onEdit={setEditedProfile} onSave={saveProfile} onUploadAvatar={uploadAvatar} />
        ) : activeSection === "contacts" ? (
          <div className="empty-state contacts-hint">
            <h2>Контакты</h2>
            <p>Выберите контакт слева или нажмите «Найти пользователя», чтобы добавить нового.</p>
          </div>
        ) : (
          <ChatWorkspace
            activeChat={activeChat}
            profile={profile}
            messages={messages}
            draft={draft}
            folderDraft={folderDraft}
            activeFolderId={activeFolderId}
            onDraftChange={setDraft}
            onSend={sendMessage}
            onSendImage={sendImage}
            onEditMessage={editMessage}
            onDeleteMessage={deleteMessage}
            onSetReaction={setMessageReaction}
            onFolderDraftChange={setFolderDraft}
            onRenameFolder={renameActiveFolder}
            onSaveGroup={saveGroupInfo}
            onDeleteChat={deleteChat}
            onMoveToFolder={(folderId) => moveChatToFolder(activeChat, folderId)}
            onOpenProfile={openUserProfile}
            onUpdateMemberRole={updateMemberRole}
            isMobile={isMobile}
            onBackFromChat={() => setActiveChatId(null)}
            folders={folders}
          />
        )}
      </main>
      {isCreateOpen && (
        <CreateChatModal
          folders={folders}
          contacts={contacts}
          folderId={createFolderId}
          onFolderChange={setCreateFolderId}
          onViewProfile={openUserProfile}
          onAddContact={addToContacts}
          onCreateDirect={createChatWithUser}
          onCreateGroup={createGroupChat}
          onClose={() => {
            setIsCreateOpen(false);
            setUserSearch("");
            setUserResults([]);
          }}
        />
      )}
      {viewingStory && (
        <StoryViewer
          story={viewingStory}
          stories={stories}
          onClose={() => setViewingStory(null)}
          onNavigate={(story) => {
            setViewingStory(story);
            setActiveStoryId(story.id);
          }}
        />
      )}
      {isStoryCreateOpen && (
        <CreateStoryModal onCreate={createStory} onClose={() => setIsStoryCreateOpen(false)} />
      )}
      {isFindUserOpen && (
        <FindUserModal
          title="Найти пользователя"
          folders={folders}
          query={userSearch}
          results={userResults}
          folderId={createFolderId}
          onQueryChange={searchUsers}
          onFolderChange={setCreateFolderId}
          onViewProfile={openUserProfile}
          onAddContact={addToContacts}
          onCreate={createChatWithUser}
          onClose={() => {
            setIsFindUserOpen(false);
            setUserSearch("");
            setUserResults([]);
          }}
        />
      )}
    </div>
  );
}
