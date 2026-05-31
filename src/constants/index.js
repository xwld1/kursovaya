export const STORY_COLORS = [
  "from-blue-700 to-blue-500",
  "from-blue-800 to-slate-700",
  "from-slate-900 to-blue-700",
  "from-indigo-800 to-blue-600"
];

export const MESSAGE_REACTIONS = [
  { type: "like", emoji: "👍", label: "Лайк" },
  { type: "dislike", emoji: "👎", label: "Дизлайк" },
  { type: "heart", emoji: "❤️", label: "Сердце" }
];

export const ROLE_LABELS = {
  admin: "Администратор",
  moderator: "Модератор",
  member: "Участник"
};

export const ADMIN_ROLE_OPTIONS = [
  { value: "admin", label: "Администратор" },
  { value: "moderator", label: "Модератор" },
  { value: "member", label: "Участник" }
];

export const INVITE_ROLE_OPTIONS = [
  { value: "moderator", label: "Модератор" },
  { value: "member", label: "Участник" }
];
