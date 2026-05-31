from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import (
    Chat,
    ChatMember,
    ChatReadState,
    Message,
    MessageHiddenForUser,
    User,
    UserChatState,
    UserContact,
)
from .message_crypto import decrypt_message_body
from .reactions import reaction_summary


def user_brief(user: User, online_ids: set[int] | None = None, is_contact: bool = False, role: str | None = None) -> dict:
    data = {
        "id": user.id,
        "login": user.login,
        "phone": user.phone,
        "display_name": user.display_name,
        "status_text": user.status_text,
        "avatar_initials": user.avatar_initials,
        "avatar_color": user.avatar_color,
        "avatar_url": user.avatar_url,
        "online": bool(online_ids and user.id in online_ids),
        "is_contact": is_contact,
    }
    if role is not None:
        data["role"] = role
        data["role_label"] = role_title(role)
    return data


def contact_ids_for(db: Session, owner_id: int) -> set[int]:
    rows = db.query(UserContact.contact_user_id).filter(UserContact.owner_user_id == owner_id).all()
    return {row[0] for row in rows}


def message_out(db: Session, message: Message, current_user: User) -> dict:
    reactions, my_reaction = reaction_summary(db, message.id, current_user.id)
    likes_count = sum(reactions.values())
    liked = my_reaction == "like"

    read = False
    if message.sender_id == current_user.id:
        read = (
            db.query(ChatReadState)
            .filter(
                ChatReadState.chat_id == message.chat_id,
                ChatReadState.user_id != current_user.id,
                ChatReadState.last_read_message_id >= message.id,
            )
            .first()
            is not None
        )

    if message.deleted_for_everyone:
        text = "Сообщение удалено"
        image_url = None
    else:
        text = decrypt_message_body(message.body_text or "")
        image_url = message.image_url
    return {
        "id": message.id,
        "chat_id": message.chat_id,
        "sender_id": message.sender_id,
        "author": message.sender.display_name,
        "text": text,
        "image_url": image_url,
        "created_at": message.created_at,
        "edited_at": message.edited_at,
        "mine": message.sender_id == current_user.id,
        "read": read,
        "liked": liked,
        "likes_count": likes_count,
        "reactions": reactions,
        "my_reaction": my_reaction,
        "deleted_for_everyone": message.deleted_for_everyone,
    }


def ensure_member(db: Session, chat_id: int, user_id: int) -> ChatMember | None:
    return db.get(ChatMember, {"chat_id": chat_id, "user_id": user_id})


def chat_out(db: Session, chat: Chat, current_user: User, online_ids: set[int] | None = None) -> dict:
    state = db.get(UserChatState, {"user_id": current_user.id, "chat_id": chat.id})
    folder = state.folder.name if state and state.folder else None
    last_message = (
        db.query(Message)
        .outerjoin(
            MessageHiddenForUser,
            (MessageHiddenForUser.message_id == Message.id) & (MessageHiddenForUser.user_id == current_user.id),
        )
        .filter(Message.chat_id == chat.id, MessageHiddenForUser.message_id.is_(None))
        .order_by(Message.id.desc())
        .first()
    )
    read_state = db.get(ChatReadState, {"chat_id": chat.id, "user_id": current_user.id})
    last_read_id = read_state.last_read_message_id if read_state and read_state.last_read_message_id else 0
    unread = (
        db.query(func.count(Message.id))
        .outerjoin(
            MessageHiddenForUser,
            (MessageHiddenForUser.message_id == Message.id) & (MessageHiddenForUser.user_id == current_user.id),
        )
        .filter(
            Message.chat_id == chat.id,
            Message.id > last_read_id,
            Message.sender_id != current_user.id,
            MessageHiddenForUser.message_id.is_(None),
            Message.deleted_for_everyone.is_(False),
        )
        .scalar()
        or 0
    )

    member_rows = list(chat.members)
    current_member = next((row for row in member_rows if row.user_id == current_user.id), None)
    roles = {
        member.user.login: role_title(member.role)
        for member in member_rows
        if member.role
    }

    def participants_brief():
        return [user_brief(member.user, online_ids, role=member.role) for member in member_rows]

    if chat.type == "direct":
        companion = next((member.user for member in chat.members if member.user_id != current_user.id), current_user)
        return {
            "id": chat.id,
            "type": "private",
            "title": companion.display_name,
            "subtitle": "личный чат",
            "description": companion.status_text,
            "avatar_initials": companion.avatar_initials,
            "avatar_color": companion.avatar_color,
            "archived": bool(state and state.archived),
            "pinned": bool(state and state.pin_order is not None),
            "pin_order": state.pin_order if state else None,
            "folder_id": state.folder_id if state else None,
            "folder": folder,
            "unread": unread,
            "last_message": render_last_message(last_message),
            "companion": user_brief(companion, online_ids),
            "participants": participants_brief(),
            "roles": roles,
            "my_role": current_member.role if current_member else None,
        }

    meta = chat.group_meta
    return {
        "id": chat.id,
        "type": meta.kind,
        "title": meta.title,
        "subtitle": "простой групповой чат" if meta.kind == "simple" else "сложный групповой чат",
        "description": meta.description,
        "avatar_initials": meta.avatar_initials,
        "avatar_color": meta.avatar_color,
        "archived": bool(state and state.archived),
        "pinned": bool(state and state.pin_order is not None),
        "pin_order": state.pin_order if state else None,
        "folder_id": state.folder_id if state else None,
        "folder": folder,
        "unread": unread,
        "last_message": render_last_message(last_message),
        "companion": None,
        "participants": participants_brief(),
        "roles": roles,
        "my_role": current_member.role if current_member else None,
    }


def render_last_message(message: Message | None) -> str:
    if not message:
        return "Сообщений пока нет"
    if message.deleted_for_everyone:
        return "Сообщение удалено"
    if message.image_url:
        caption = decrypt_message_body(message.body_text or "")
        return "Фото" + (f": {caption}" if caption else "")
    return decrypt_message_body(message.body_text or "") or "Сообщений пока нет"


def role_title(role: str | None) -> str:
    return {"admin": "Администратор", "moderator": "Модератор", "member": "Участник"}.get(role or "", "Участник")
