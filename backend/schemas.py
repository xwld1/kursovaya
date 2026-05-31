from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginIn(BaseModel):
    password: str
    login: str | None = None
    phone: str | None = None


class RegisterIn(LoginIn):
    phone: str
    display_name: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    login: str
    phone: str | None = None
    display_name: str
    status_text: str
    avatar_initials: str
    avatar_color: str
    avatar_url: str | None = None
    last_seen_at: datetime | None = None


class ProfileUpdate(BaseModel):
    display_name: str
    status_text: str
    avatar_initials: str
    avatar_color: str = "avatar-blue"


class FolderOut(BaseModel):
    id: int
    name: str
    sort_order: int


class FolderCreate(BaseModel):
    name: str


class FolderRename(BaseModel):
    name: str


class UserBrief(BaseModel):
    id: int
    login: str
    phone: str | None = None
    display_name: str
    status_text: str
    avatar_initials: str
    avatar_color: str
    avatar_url: str | None = None
    online: bool = False
    is_contact: bool = False
    role: str | None = None
    role_label: str | None = None


class MessageOut(BaseModel):
    id: int
    chat_id: int
    sender_id: int
    author: str
    text: str
    image_url: str | None = None
    created_at: datetime
    edited_at: datetime | None = None
    mine: bool
    read: bool = False
    liked: bool = False
    likes_count: int = 0
    reactions: dict[str, int] = Field(default_factory=lambda: {"like": 0, "dislike": 0, "heart": 0})
    my_reaction: str | None = None
    deleted_for_everyone: bool = False


class ReactionUpdate(BaseModel):
    reaction: Literal["like", "dislike", "heart"]


class ChatOut(BaseModel):
    id: int
    type: str
    title: str
    subtitle: str
    description: str = ""
    avatar_initials: str
    avatar_color: str
    archived: bool
    pinned: bool
    pin_order: int | None = None
    folder_id: int | None = None
    folder: str | None = None
    unread: int = 0
    last_message: str = ""
    companion: UserBrief | None = None
    participants: list[UserBrief] = []
    roles: dict[str, str] = {}
    my_role: str | None = None


class ChatListOut(BaseModel):
    folders: list[FolderOut]
    chats: list[ChatOut]


class ChatStateUpdate(BaseModel):
    archived: bool | None = None
    pinned: bool | None = None
    folder_id: int | None = None
    clear_folder: bool = False


class DirectChatCreate(BaseModel):
    user_id: int
    folder_id: int | None = None


class GroupMemberIn(BaseModel):
    user_id: int
    role: Literal["admin", "moderator", "member"] | None = "member"


class GroupChatCreate(BaseModel):
    kind: Literal["simple", "complex"]
    title: str
    description: str = ""
    avatar_initials: str = "ГЧ"
    avatar_color: str = "avatar-indigo"
    folder_id: int | None = None
    members: list[GroupMemberIn] = Field(default_factory=list)


class GroupUpdate(BaseModel):
    title: str
    description: str
    avatar_initials: str
    avatar_color: str = "avatar-indigo"


class MemberRoleUpdate(BaseModel):
    role: Literal["admin", "moderator", "member"]


class MessageCreate(BaseModel):
    text: str = ""


class StoryOut(BaseModel):
    id: int
    user_id: int
    title: str
    image_url: str
    created_at: datetime
    expires_at: datetime
    author_login: str
    author_name: str
    avatar_initials: str
    avatar_color: str
    avatar_url: str | None = None


class StoryCreate(BaseModel):
    title: str = ""


class MessageEdit(BaseModel):
    text: str


class WebSocketEvent(BaseModel):
    type: str
    payload: dict
