from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Chat, ChatFolder, ChatMember, GroupChatMeta, User, UserChatState, UserContact
from ..schemas import (
    ChatListOut,
    ChatOut,
    ChatStateUpdate,
    DirectChatCreate,
    FolderCreate,
    FolderOut,
    FolderRename,
    GroupChatCreate,
    GroupUpdate,
    MemberRoleUpdate,
    UserBrief,
)
from ..serializers import chat_out, contact_ids_for, ensure_member, user_brief
from ..ws import current_online_ids, notify_chat_activity

router = APIRouter(prefix="/chats", tags=["chats"])


@router.get("", response_model=ChatListOut)
def list_chats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    folders = (
        db.query(ChatFolder)
        .filter(ChatFolder.user_id == current_user.id)
        .order_by(ChatFolder.sort_order, ChatFolder.id)
        .all()
    )
    chats = (
        db.query(Chat)
        .join(ChatMember, ChatMember.chat_id == Chat.id)
        .filter(ChatMember.user_id == current_user.id)
        .all()
    )
    serialized = [chat_out(db, chat, current_user, current_online_ids()) for chat in chats]
    serialized.sort(key=lambda item: (item["pin_order"] is None, item["pin_order"] or 9999, -item["id"]))
    return {
        "folders": [FolderOut(id=folder.id, name=folder.name, sort_order=folder.sort_order) for folder in folders],
        "chats": serialized,
    }


@router.get("/users/search", response_model=list[UserBrief])
def search_users(
    q: str,
    contacts_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = q.strip()
    if len(query) < 2:
        return []
    pattern = f"%{query}%"
    contact_set = contact_ids_for(db, current_user.id)
    base = db.query(User).filter(User.id != current_user.id)
    if contacts_only:
        base = base.join(
            UserContact,
            and_(
                UserContact.contact_user_id == User.id,
                UserContact.owner_user_id == current_user.id,
            ),
        )
    users = (
        base.filter(
            or_(
                User.login.like(pattern),
                User.phone.like(pattern),
                User.display_name.like(pattern),
            )
        )
        .order_by(User.display_name)
        .limit(20)
        .all()
    )
    result = [user_brief(user, current_online_ids(), is_contact=user.id in contact_set) for user in users]
    result.sort(key=lambda item: (not item["is_contact"], item["display_name"].lower()))
    return result


@router.post("/direct", response_model=ChatOut)
def create_direct_chat(
    data: DirectChatCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = db.get(User, data.user_id)
    if not target or target.id == current_user.id:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    current_chat_ids = db.query(ChatMember.chat_id).filter(ChatMember.user_id == current_user.id).subquery()
    existing = (
        db.query(Chat)
        .join(ChatMember, ChatMember.chat_id == Chat.id)
        .filter(Chat.type == "direct", Chat.id.in_(current_chat_ids), ChatMember.user_id == target.id)
        .first()
    )
    chat = existing or Chat(type="direct")
    if not existing:
        db.add(chat)
        db.flush()
        db.add_all([
            ChatMember(chat_id=chat.id, user_id=current_user.id, role=None),
            ChatMember(chat_id=chat.id, user_id=target.id, role=None),
        ])

    for user_id in [current_user.id, target.id]:
        state = db.get(UserChatState, {"user_id": user_id, "chat_id": chat.id})
        if not state:
            state = UserChatState(user_id=user_id, chat_id=chat.id)
            db.add(state)
        if user_id == current_user.id and data.folder_id:
            folder = db.get(ChatFolder, data.folder_id)
            if not folder or folder.user_id != current_user.id:
                raise HTTPException(status_code=404, detail="Папка не найдена")
            state.folder_id = data.folder_id

    db.commit()
    db.refresh(chat)
    background_tasks.add_task(notify_chat_activity, chat.id, "chat_created")
    return chat_out(db, chat, current_user, current_online_ids())


@router.post("/group", response_model=ChatOut)
def create_group_chat(
    data: GroupChatCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    title = data.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Укажите название группы")
    if data.kind not in {"simple", "complex"}:
        raise HTTPException(status_code=400, detail="Некорректный тип группы")

    member_ids = {item.user_id for item in data.members if item.user_id != current_user.id}
    if not member_ids:
        raise HTTPException(status_code=400, detail="Добавьте хотя бы одного участника")

    users = db.query(User).filter(User.id.in_(member_ids)).all()
    if len(users) != len(member_ids):
        raise HTTPException(status_code=404, detail="Один из участников не найден")

    role_map = {item.user_id: item.role or "member" for item in data.members if item.user_id != current_user.id}
    if data.kind == "complex":
        creator_role = "admin"
    else:
        creator_role = "member"

    chat = Chat(type="group")
    db.add(chat)
    db.flush()
    db.add(
        GroupChatMeta(
            chat_id=chat.id,
            kind=data.kind,
            title=title,
            description=data.description.strip(),
            avatar_initials=(data.avatar_initials.strip() or "ГЧ").upper()[:4],
            avatar_color=data.avatar_color,
            creator_user_id=current_user.id,
        )
    )
    db.add(ChatMember(chat_id=chat.id, user_id=current_user.id, role=creator_role))

    for user_id in member_ids:
        role = role_map.get(user_id, "member")
        if data.kind == "simple":
            role = "member"
        elif role == "admin":
            role = "moderator"
        elif role not in {"moderator", "member"}:
            role = "member"
        db.add(ChatMember(chat_id=chat.id, user_id=user_id, role=role))
        state = UserChatState(user_id=user_id, chat_id=chat.id)
        db.add(state)

    creator_state = UserChatState(user_id=current_user.id, chat_id=chat.id)
    if data.folder_id:
        folder = db.get(ChatFolder, data.folder_id)
        if not folder or folder.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Папка не найдена")
        creator_state.folder_id = data.folder_id
    db.add(creator_state)

    db.commit()
    db.refresh(chat)
    background_tasks.add_task(notify_chat_activity, chat.id, "chat_created")
    return chat_out(db, chat, current_user, current_online_ids())
def create_folder(data: FolderCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    folder = ChatFolder(user_id=current_user.id, name=data.name.strip(), sort_order=0)
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return folder


@router.put("/folders/{folder_id}", response_model=FolderOut)
def rename_folder(
    folder_id: int,
    data: FolderRename,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = db.get(ChatFolder, folder_id)
    if not folder or folder.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Папка не найдена")
    folder.name = data.name.strip() or folder.name
    db.commit()
    db.refresh(folder)
    return folder


@router.get("/{chat_id}", response_model=ChatOut)
def get_chat(chat_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = db.get(Chat, chat_id)
    if not chat or not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Чат не найден")
    return chat_out(db, chat, current_user, current_online_ids())


@router.patch("/{chat_id}/state", response_model=ChatOut)
def update_chat_state(
    chat_id: int,
    data: ChatStateUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = db.get(Chat, chat_id)
    if not chat or not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Чат не найден")

    state = db.get(UserChatState, {"user_id": current_user.id, "chat_id": chat_id})
    if not state:
        state = UserChatState(user_id=current_user.id, chat_id=chat_id)
        db.add(state)

    if data.archived is not None:
        state.archived = data.archived
    if data.clear_folder:
        state.folder_id = None
    elif data.folder_id is not None:
        folder = db.get(ChatFolder, data.folder_id)
        if not folder or folder.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Папка не найдена")
        state.folder_id = data.folder_id
    if data.pinned is not None:
        if data.pinned:
            max_pin = (
                db.query(func.max(UserChatState.pin_order))
                .filter(UserChatState.user_id == current_user.id)
                .scalar()
                or 0
            )
            state.pin_order = max_pin + 1
        else:
            state.pin_order = None

    db.commit()
    db.refresh(chat)
    return chat_out(db, chat, current_user, current_online_ids())


@router.delete("/{chat_id}/self")
def delete_chat_for_self(chat_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    member = db.get(ChatMember, {"chat_id": chat_id, "user_id": current_user.id})
    if not member:
        raise HTTPException(status_code=404, detail="Чат не найден")
    state = db.get(UserChatState, {"user_id": current_user.id, "chat_id": chat_id})
    if state:
        db.delete(state)
    db.delete(member)
    db.commit()
    return {"ok": True}


@router.delete("/{chat_id}/all")
def delete_chat_for_all(chat_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = db.get(Chat, chat_id)
    member = ensure_member(db, chat_id, current_user.id)
    if not chat or not member:
        raise HTTPException(status_code=404, detail="Чат не найден")
    if chat.type == "group" and chat.group_meta and chat.group_meta.kind == "complex":
        if member.role != "admin":
            raise HTTPException(status_code=403, detail="Удалить чат для всех может только администратор")
    db.delete(chat)
    db.commit()
    return {"ok": True}


def _count_admins(db: Session, chat_id: int, exclude_user_id: int | None = None) -> int:
    query = db.query(ChatMember).filter(ChatMember.chat_id == chat_id, ChatMember.role == "admin")
    if exclude_user_id is not None:
        query = query.filter(ChatMember.user_id != exclude_user_id)
    return query.count()


@router.patch("/{chat_id}/members/{user_id}", response_model=ChatOut)
def update_member_role(
    chat_id: int,
    user_id: int,
    data: MemberRoleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = db.get(Chat, chat_id)
    actor = ensure_member(db, chat_id, current_user.id)
    target = ensure_member(db, chat_id, user_id)
    if not chat or not actor or not target or not chat.group_meta:
        raise HTTPException(status_code=404, detail="Чат не найден")
    if chat.group_meta.kind != "complex":
        raise HTTPException(status_code=400, detail="Роли доступны только в сложном групповом чате")
    if actor.role not in {"admin", "moderator"}:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    new_role = data.role
    if new_role not in {"admin", "moderator", "member"}:
        raise HTTPException(status_code=400, detail="Некорректная роль")

    if actor.role == "moderator":
        if target.role != "member" or new_role != "member":
            raise HTTPException(status_code=403, detail="Модератор может управлять только участниками")
    elif actor.role == "admin":
        if target.user_id == current_user.id and new_role != "admin":
            if _count_admins(db, chat_id, exclude_user_id=current_user.id) == 0:
                raise HTTPException(status_code=403, detail="В чате должен остаться хотя бы один администратор")
    else:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    target.role = new_role
    db.commit()
    db.refresh(chat)
    return chat_out(db, chat, current_user, current_online_ids())


@router.put("/{chat_id}/group", response_model=ChatOut)
def update_group(
    chat_id: int,
    data: GroupUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = db.get(Chat, chat_id)
    member = ensure_member(db, chat_id, current_user.id)
    if not chat or not member or not chat.group_meta:
        raise HTTPException(status_code=404, detail="Групповой чат не найден")

    if chat.group_meta.kind == "complex" and member.role not in {"admin", "moderator"}:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    chat.group_meta.title = data.title.strip() or chat.group_meta.title
    chat.group_meta.description = data.description.strip()
    chat.group_meta.avatar_initials = (data.avatar_initials.strip() or chat.group_meta.avatar_initials).upper()[:4]
    chat.group_meta.avatar_color = data.avatar_color
    db.commit()
    db.refresh(chat)
    return chat_out(db, chat, current_user, current_online_ids())

