import { ADMIN_ROLE_OPTIONS } from "../constants";

export function roleOptionsForEditor(myRole, target) {
  if (myRole === "admin") {
    return ADMIN_ROLE_OPTIONS;
  }
  if (myRole === "moderator" && target.role === "member") {
    return [{ value: "member", label: "Участник" }];
  }
  return [];
}

export function canEditParticipantRole(chat, profile, target) {
  if (chat.type !== "complex" || !chat.my_role || !profile) return false;
  if (target.id === profile.id) return false;
  if (chat.my_role === "admin") return true;
  if (chat.my_role === "moderator") return target.role === "member";
  return false;
}

export function canDeleteChatForAll(chat) {
  if (chat.type === "complex") return chat.my_role === "admin";
  return chat.type === "simple" || chat.type === "private";
}
