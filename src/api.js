const fromEnv = import.meta.env.VITE_API_URL;
// Пустая строка = same origin (Docker/nginx). undefined = локальная разработка.
export const API_URL =
  fromEnv === "" ? "" : (fromEnv || "http://localhost:8010").replace(/\/$/, "");

export function getToken() {
  return localStorage.getItem("kusach_token");
}

export function setToken(token) {
  localStorage.setItem("kusach_token", token);
}

export function clearToken() {
  localStorage.removeItem("kusach_token");
}

export function mediaUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_URL}${path}`;
}

async function request(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Ошибка запроса" }));
    throw new Error(error.detail || "Ошибка запроса");
  }

  if (response.status === 204) return null;
  return response.json();
}

async function upload(path, formData) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Ошибка загрузки" }));
    throw new Error(error.detail || "Ошибка загрузки");
  }

  return response.json();
}

export const api = {
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request("/auth/me"),
  updateProfile: (payload) => request("/profile", { method: "PUT", body: JSON.stringify(payload) }),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return upload("/profile/avatar", formData);
  },
  searchUsers: (query, contactsOnly = false) =>
    request(`/chats/users/search?q=${encodeURIComponent(query)}&contacts_only=${contactsOnly ? "true" : "false"}`),
  contacts: () => request("/contacts"),
  userProfile: (userId) => request(`/contacts/${userId}`),
  addContact: (userId) => request(`/contacts/${userId}`, { method: "POST" }),
  removeContact: (userId) => request(`/contacts/${userId}`, { method: "DELETE" }),
  chats: () => request("/chats"),
  createDirectChat: (payload) => request("/chats/direct", { method: "POST", body: JSON.stringify(payload) }),
  createGroupChat: (payload) => request("/chats/group", { method: "POST", body: JSON.stringify(payload) }),
  chat: (chatId) => request(`/chats/${chatId}`),
  updateChatState: (chatId, payload) => request(`/chats/${chatId}/state`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteChatSelf: (chatId) => request(`/chats/${chatId}/self`, { method: "DELETE" }),
  deleteChatAll: (chatId) => request(`/chats/${chatId}/all`, { method: "DELETE" }),
  updateGroup: (chatId, payload) => request(`/chats/${chatId}/group`, { method: "PUT", body: JSON.stringify(payload) }),
  updateMemberRole: (chatId, userId, payload) =>
    request(`/chats/${chatId}/members/${userId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  createFolder: (payload) => request("/chats/folders", { method: "POST", body: JSON.stringify(payload) }),
  renameFolder: (folderId, payload) => request(`/chats/folders/${folderId}`, { method: "PUT", body: JSON.stringify(payload) }),
  messages: (chatId) => request(`/chats/${chatId}/messages`),
  sendMessage: (chatId, payload) => request(`/chats/${chatId}/messages`, { method: "POST", body: JSON.stringify(payload) }),
  sendImageMessage: (chatId, file, text = "") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("text", text);
    return upload(`/chats/${chatId}/messages/image`, formData);
  },
  editMessage: (chatId, messageId, payload) =>
    request(`/chats/${chatId}/messages/${messageId}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteMessageSelf: (chatId, messageId) => request(`/chats/${chatId}/messages/${messageId}/self`, { method: "DELETE" }),
  deleteMessageAll: (chatId, messageId) => request(`/chats/${chatId}/messages/${messageId}/all`, { method: "DELETE" }),
  toggleLike: (chatId, messageId) => request(`/chats/${chatId}/messages/${messageId}/like`, { method: "POST" }),
  setReaction: (chatId, messageId, reaction) =>
    request(`/chats/${chatId}/messages/${messageId}/reaction`, {
      method: "POST",
      body: JSON.stringify({ reaction })
    }),
  markRead: (chatId, messageId) => request(`/chats/${chatId}/messages/${messageId}/read`, { method: "POST" }),
  stories: () => request("/stories"),
  createStory: (file, title = "") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    return upload("/stories", formData);
  }
};
