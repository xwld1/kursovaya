import { API_URL, getToken } from "./api";

function wsBaseUrl() {
  if (!API_URL) {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}`;
  }
  return API_URL.replace(/^http/, "ws");
}

export function createChatSocket(chatId) {
  const token = getToken();
  return new WebSocket(`${wsBaseUrl()}/ws/chats/${chatId}?token=${encodeURIComponent(token || "")}`);
}

export function createUserSocket() {
  const token = getToken();
  return new WebSocket(`${wsBaseUrl()}/ws/user?token=${encodeURIComponent(token || "")}`);
}
