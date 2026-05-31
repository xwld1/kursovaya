export function formatMessageDateTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function isMineMessage(message, viewerId) {
  if (!message || viewerId == null) return Boolean(message?.mine);
  return Number(message.sender_id) === Number(viewerId);
}

export function normalizeMessageForViewer(message, viewerId, previous = null) {
  if (!message) return message;
  const next = { ...message, mine: isMineMessage(message, viewerId) };

  if (previous && Number(previous.sender_id) === Number(viewerId)) {
    next.read = previous.read;
  }

  if (previous && Number(message.sender_id) !== Number(viewerId)) {
    next.my_reaction = previous.my_reaction;
    next.liked = previous.liked;
  }

  return next;
}

export function applyReactionPatch(message, payload, viewerId) {
  const next = {
    ...message,
    reactions: payload.reactions,
    likes_count: payload.likes_count
  };
  if (Number(payload.actor_user_id) === Number(viewerId)) {
    next.my_reaction = payload.actor_reaction;
    next.liked = payload.actor_reaction === "like";
  }
  return next;
}
