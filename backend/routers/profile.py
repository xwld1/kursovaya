from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import User
from ..schemas import ProfileUpdate, UserOut
from ..storage import save_image_upload

router = APIRouter(prefix="/profile", tags=["profile"])


@router.post("/avatar", response_model=UserOut)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.avatar_url = await save_image_upload(file, "avatars")
    db.commit()
    db.refresh(current_user)
    return current_user


@router.put("", response_model=UserOut)
def update_profile(
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.display_name = data.display_name.strip() or current_user.login
    current_user.status_text = data.status_text.strip()
    current_user.avatar_initials = (data.avatar_initials.strip() or current_user.display_name[:2]).upper()[:4]
    current_user.avatar_color = data.avatar_color
    db.commit()
    db.refresh(current_user)
    return current_user
