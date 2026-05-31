export function applyOnlineToUser(user, onlineIds) {
  if (!user) return user;
  return { ...user, online: onlineIds.has(user.id) };
}

export function patchUsersOnline(items, userId, online) {
  if (!items?.length) return items;
  return items.map((item) => (item?.id === userId ? { ...item, online } : item));
}

export function patchChatsOnline(chats, userId, online) {
  return chats.map((chat) => ({
    ...chat,
    companion: chat.companion?.id === userId ? { ...chat.companion, online } : chat.companion,
    participants: chat.participants?.map((participant) =>
      participant.id === userId ? { ...participant, online } : participant
    )
  }));
}

export function applyOnlineSnapshotToChats(chats, onlineIds) {
  return chats.map((chat) => ({
    ...chat,
    companion: applyOnlineToUser(chat.companion, onlineIds),
    participants: chat.participants?.map((participant) => applyOnlineToUser(participant, onlineIds))
  }));
}
