from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..message_crypto import encrypt_message_body
from ..database import get_db
from ..models import ChatReadState, Message, MessageHiddenForUser, User
from ..reactions import toggle_message_reaction
from ..schemas import MessageCreate, MessageEdit, MessageOut, ReactionUpdate
from ..serializers import ensure_member, message_out
from ..storage import save_image_upload
from ..ws import manager, notify_chat_activity

router = APIRouter(prefix="/chats/{chat_id}/messages", tags=["messages"])


@router.get("", response_model=list[MessageOut])
def list_messages(chat_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Чат не найден")

    messages = (
        db.query(Message)
        .outerjoin(
            MessageHiddenForUser,
            (MessageHiddenForUser.message_id == Message.id) & (MessageHiddenForUser.user_id == current_user.id),
        )
        .filter(Message.chat_id == chat_id, MessageHiddenForUser.message_id.is_(None))
        .order_by(Message.id)
        .all()
    )
    return [message_out(db, message, current_user) for message in messages]


@router.post("", response_model=MessageOut)
def create_message(
    chat_id: int,
    data: MessageCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Чат не найден")
    text = data.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Сообщение пустое")

    message = Message(chat_id=chat_id, sender_id=current_user.id, body_text=encrypt_message_body(text))
    db.add(message)
    db.commit()
    db.refresh(message)
    payload = message_out(db, message, current_user)
    background_tasks.add_task(manager.broadcast, chat_id, {"type": "message_created", "payload": payload})
    background_tasks.add_task(notify_chat_activity, chat_id, "message_created")
    return payload


@router.post("/image", response_model=MessageOut)
async def create_image_message(
    chat_id: int,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    text: str = Form(""),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Чат не найден")

    image_url = await save_image_upload(file, "messages")
    message = Message(
        chat_id=chat_id,
        sender_id=current_user.id,
        body_text=encrypt_message_body(text.strip()),
        image_url=image_url,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    payload = message_out(db, message, current_user)
    background_tasks.add_task(manager.broadcast, chat_id, {"type": "message_created", "payload": payload})
    background_tasks.add_task(notify_chat_activity, chat_id, "message_created")
    return payload


@router.put("/{message_id}", response_model=MessageOut)
def edit_message(
    chat_id: int,
    message_id: int,
    data: MessageEdit,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.get(Message, message_id)
    if not message or message.chat_id != chat_id or message.sender_id != current_user.id:
        raise HTTPException(status_code=404, detail="Сообщение не найдено")
    new_text = data.text.strip()
    message.body_text = encrypt_message_body(new_text) if new_text else message.body_text
    message.edited_at = datetime.utcnow()
    db.commit()
    db.refresh(message)
    return message_out(db, message, current_user)


@router.delete("/{message_id}/self")
def delete_for_self(
    chat_id: int,
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.get(Message, message_id)
    if not message or message.chat_id != chat_id or not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Сообщение не найдено")
    hidden = db.get(MessageHiddenForUser, {"message_id": message_id, "user_id": current_user.id})
    if not hidden:
        db.add(MessageHiddenForUser(message_id=message_id, user_id=current_user.id))
        db.commit()
    return {"ok": True}


@router.delete("/{message_id}/all", response_model=MessageOut)
def delete_for_all(
    chat_id: int,
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.get(Message, message_id)
    if not message or message.chat_id != chat_id or message.sender_id != current_user.id:
        raise HTTPException(status_code=404, detail="Сообщение не найдено")
    message.deleted_for_everyone = True
    message.deleted_for_everyone_at = datetime.utcnow()
    db.commit()
    db.refresh(message)
    return message_out(db, message, current_user)


@router.post("/{message_id}/like", response_model=MessageOut)
def toggle_like(
    chat_id: int,
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return set_reaction(chat_id, message_id, ReactionUpdate(reaction="like"), current_user, db)


@router.post("/{message_id}/reaction", response_model=MessageOut)
def set_reaction(
    chat_id: int,
    message_id: int,
    data: ReactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.get(Message, message_id)
    if not message or message.chat_id != chat_id or not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Сообщение не найдено")
    if message.deleted_for_everyone:
        raise HTTPException(status_code=400, detail="Нельзя реагировать на удалённое сообщение")
    toggle_message_reaction(db, message_id, current_user.id, data.reaction)
    db.commit()
    db.refresh(message)
    return message_out(db, message, current_user)


@router.post("/{message_id}/read")
def mark_read(
    chat_id: int,
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.get(Message, message_id)
    if not message or message.chat_id != chat_id or not ensure_member(db, chat_id, current_user.id):
        raise HTTPException(status_code=404, detail="Сообщение не найдено")
    state = db.get(ChatReadState, {"chat_id": chat_id, "user_id": current_user.id})
    if not state:
        state = ChatReadState(chat_id=chat_id, user_id=current_user.id)
        db.add(state)
    state.last_read_message_id = max(state.last_read_message_id or 0, message_id)
    db.commit()
    return {"ok": True}
