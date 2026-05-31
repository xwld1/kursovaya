import { MESSAGE_REACTIONS } from "../constants";

export function MessageReactions({ message, onSetReaction }) {
  const counts = message.reactions || { like: 0, dislike: 0, heart: 0 };

  return (
    <div className="message-reactions">
      {MESSAGE_REACTIONS.map((item) => (
        <button
          key={item.type}
          type="button"
          className={`reaction-btn ${message.my_reaction === item.type ? "active" : ""}`}
          title={item.label}
          onClick={() => onSetReaction(message.id, item.type)}
        >
          <span className="reaction-emoji">{item.emoji}</span>
          {(counts[item.type] || 0) > 0 && <span className="reaction-count">{counts[item.type]}</span>}
        </button>
      ))}
    </div>
  );
}
