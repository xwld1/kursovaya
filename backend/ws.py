from datetime import datetime

from fastapi import WebSocket
from fastapi.encoders import jsonable_encoder
from jose import JWTError, jwt
from starlette.websockets import WebSocketDisconnect

from .config import settings
from .database import SessionLocal
from .models import ChatMember, ChatReadState, Message, MessageHiddenForUser, User
from .reactions import reaction_summary, toggle_message_reaction
from .message_crypto import encrypt_message_body
from .serializers import ensure_member, message_out


class ConnectionManager:
    def __init__(self):
        self.active: dict[int, list[WebSocket]] = {}

    async def connect(self, chat_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(chat_id, []).append(websocket)

    def disconnect(self, chat_id: int, websocket: WebSocket):
        sockets = self.active.get(chat_id, [])
        if websocket in sockets:
            sockets.remove(websocket)
        if not sockets and chat_id in self.active:
            del self.active[chat_id]

    async def broadcast(self, chat_id: int, event: dict):
        encoded_event = jsonable_encoder(event)
        for websocket in list(self.active.get(chat_id, [])):
            try:
                await websocket.send_json(encoded_event)
            except RuntimeError:
                self.disconnect(chat_id, websocket)


class UserConnectionManager:
    def __init__(self):
        self.active: dict[int, list[WebSocket]] = {}

    @property
    def online_ids(self) -> set[int]:
        return set(self.active.keys())

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(user_id, []).append(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket):
        sockets = self.active.get(user_id, [])
        if websocket in sockets:
            sockets.remove(websocket)
        if not sockets and user_id in self.active:
            del self.active[user_id]

    async def send_to_user(self, user_id: int, event: dict):
        encoded_event = jsonable_encoder(event)
        for websocket in list(self.active.get(user_id, [])):
            try:
                await websocket.send_json(encoded_event)
            except RuntimeError:
                self.disconnect(user_id, websocket)

    async def broadcast(self, event: dict, exclude_user_id: int | None = None):
        encoded_event = jsonable_encoder(event)
        for user_id, sockets in list(self.active.items()):
            if exclude_user_id is not None and user_id == exclude_user_id:
                continue
            for websocket in list(sockets):
                try:
                    await websocket.send_json(encoded_event)
                except RuntimeError:
                    self.disconnect(user_id, websocket)


manager = ConnectionManager()
user_manager = UserConnectionManager()


def current_online_ids() -> set[int]:
    return user_manager.online_ids


def chat_member_ids(db, chat_id: int) -> list[int]:
    rows = db.query(ChatMember.user_id).filter(ChatMember.chat_id == chat_id).all()
    return [row[0] for row in rows]


async def notify_chat_activity(chat_id: int, event_type: str = "updated"):
    db = SessionLocal()
    try:
        member_ids = chat_member_ids(db, chat_id)
    finally:
        db.close()

    event = {"type": "chat_activity", "payload": {"chat_id": chat_id, "event_type": event_type}}
    for user_id in member_ids:
        await user_manager.send_to_user(user_id, event)


async def notify_users(user_ids: list[int], event: dict):
    for user_id in user_ids:
        await user_manager.send_to_user(user_id, event)


async def broadcast_presence(user_id: int, online: bool):
    await user_manager.broadcast(
        {"type": "presence", "payload": {"user_id": user_id, "online": online}},
        exclude_user_id=user_id if online else None,
    )


def user_from_token(token: str | None) -> User | None:
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        return None

    db = SessionLocal()
    try:
        return db.get(User, user_id)
    finally:
        db.close()


async def handle_user_socket(websocket: WebSocket, token: str | None):
    user = user_from_token(token)
    if not user:
        await websocket.close(code=1008)
        return

    await user_manager.connect(user.id, websocket)
    await websocket.send_json(
        jsonable_encoder({"type": "presence_snapshot", "payload": {"online_ids": list(user_manager.online_ids)}})
    )
    await broadcast_presence(user.id, True)

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        was_online = user.id in user_manager.online_ids
        user_manager.disconnect(user.id, websocket)
        if was_online and user.id not in user_manager.online_ids:
            await broadcast_presence(user.id, False)


async def handle_chat_socket(chat_id: int, websocket: WebSocket, token: str | None):
    user = user_from_token(token)
    if not user:
        await websocket.close(code=1008)
        return

    db = SessionLocal()
    try:
        if not ensure_member(db, chat_id, user.id):
            await websocket.close(code=1008)
            return
    finally:
        db.close()

    await manager.connect(chat_id, websocket)
    try:
        while True:
            event = await websocket.receive_json()
            response = process_ws_event(chat_id, user.id, event)
            if response:
                await manager.broadcast(chat_id, response)
                if response["type"] in {"message_created", "message_updated"}:
                    await notify_chat_activity(chat_id, response["type"])
    finally:
        manager.disconnect(chat_id, websocket)


def process_ws_event(chat_id: int, user_id: int, event: dict) -> dict | None:
    event_type = event.get("type")
    payload = event.get("payload", {})
    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if not user or not ensure_member(db, chat_id, user_id):
            return None

        if event_type == "send_message":
            text = (payload.get("text") or "").strip()
            if not text:
                return None
            message = Message(chat_id=chat_id, sender_id=user_id, body_text=encrypt_message_body(text))
            db.add(message)
            db.commit()
            db.refresh(message)
            return {"type": "message_created", "payload": message_out(db, message, user)}

        message_id = int(payload.get("message_id", 0))
        message = db.get(Message, message_id)
        if not message or message.chat_id != chat_id:
            return None

        if event_type == "edit_message" and message.sender_id == user_id:
            new_text = (payload.get("text") or "").strip()
            message.body_text = encrypt_message_body(new_text) if new_text else message.body_text
            message.edited_at = datetime.utcnow()
            db.commit()
            db.refresh(message)
            return {"type": "message_updated", "payload": message_out(db, message, user)}

        if event_type == "delete_for_all" and message.sender_id == user_id:
            message.deleted_for_everyone = True
            message.deleted_for_everyone_at = datetime.utcnow()
            db.commit()
            db.refresh(message)
            return {"type": "message_updated", "payload": message_out(db, message, user)}

        if event_type == "delete_for_self":
            hidden = db.get(MessageHiddenForUser, {"message_id": message_id, "user_id": user_id})
            if not hidden:
                db.add(MessageHiddenForUser(message_id=message_id, user_id=user_id))
                db.commit()
            return {"type": "message_hidden", "payload": {"message_id": message_id, "user_id": user_id}}

        if event_type in {"toggle_like", "set_reaction"}:
            reaction = payload.get("reaction") or "like"
            if message.deleted_for_everyone:
                return None
            toggle_message_reaction(db, message_id, user_id, reaction)
            db.commit()
            reactions, actor_reaction = reaction_summary(db, message_id, user_id)
            return {
                "type": "message_reactions_updated",
                "payload": {
                    "message_id": message_id,
                    "reactions": reactions,
                    "likes_count": sum(reactions.values()),
                    "actor_user_id": user_id,
                    "actor_reaction": actor_reaction,
                },
            }

        if event_type == "mark_read":
            state = db.get(ChatReadState, {"chat_id": chat_id, "user_id": user_id})
            if not state:
                state = ChatReadState(chat_id=chat_id, user_id=user_id)
                db.add(state)
            state.last_read_message_id = max(state.last_read_message_id or 0, message_id)
            db.commit()
            return {"type": "chat_read", "payload": {"chat_id": chat_id, "user_id": user_id, "message_id": message_id}}
    finally:
        db.close()

    return None
