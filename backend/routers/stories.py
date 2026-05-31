from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Story, User
from ..schemas import StoryOut
from ..storage import save_image_upload

router = APIRouter(prefix="/stories", tags=["stories"])


def story_out(story: Story) -> dict:
    author = story.author
    return {
        "id": story.id,
        "user_id": story.user_id,
        "title": story.title,
        "image_url": story.image_url,
        "created_at": story.created_at,
        "expires_at": story.expires_at,
        "author_login": author.login,
        "author_name": author.display_name,
        "avatar_initials": author.avatar_initials,
        "avatar_color": author.avatar_color,
        "avatar_url": author.avatar_url,
    }


@router.get("", response_model=list[StoryOut])
def list_stories(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.utcnow()
    stories = (
        db.query(Story)
        .join(User, Story.user_id == User.id)
        .filter(Story.expires_at > now)
        .order_by(Story.created_at.desc())
        .all()
    )
    return [story_out(story) for story in stories]


@router.post("", response_model=StoryOut)
async def create_story(
    file: UploadFile = File(...),
    title: str = Form(""),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    image_url = await save_image_upload(file, "stories")
    now = datetime.utcnow()
    story = Story(
        user_id=current_user.id,
        title=title.strip() or "История",
        image_url=image_url,
        expires_at=now + timedelta(hours=24),
    )
    db.add(story)
    db.commit()
    db.refresh(story)
    story.author = current_user
    return story_out(story)
