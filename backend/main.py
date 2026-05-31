from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import SessionLocal, init_db
from .routers import auth, chats, contacts, messages, profile, stories
from .seed import seed_demo
from .storage import uploads_root
from .ws import handle_chat_socket, handle_user_socket

app = FastAPI(title="Курсач Messenger API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(chats.router)
app.include_router(contacts.router)
app.include_router(messages.router)
app.include_router(stories.router)

uploads_root()
app.mount("/uploads", StaticFiles(directory=str(Path(settings.uploads_dir))), name="uploads")


@app.on_event("startup")
def on_startup():
    init_db()
    db = SessionLocal()
    try:
        seed_demo(db)
    finally:
        db.close()


@app.get("/health")
def health():
    return {"ok": True}


@app.websocket("/ws/user")
async def user_websocket(websocket: WebSocket, token: str | None = None):
    await handle_user_socket(websocket, token)


@app.websocket("/ws/chats/{chat_id}")
async def chat_websocket(chat_id: int, websocket: WebSocket, token: str | None = None):
    await handle_chat_socket(chat_id, websocket, token)
