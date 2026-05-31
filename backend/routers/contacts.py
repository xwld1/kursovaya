from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import User, UserContact
from ..schemas import UserBrief
from ..serializers import user_brief
from ..ws import current_online_ids

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[UserBrief])
def list_contacts(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    users = (
        db.query(User)
        .join(UserContact, UserContact.contact_user_id == User.id)
        .filter(UserContact.owner_user_id == current_user.id)
        .order_by(User.display_name)
        .all()
    )
    return [user_brief(user, current_online_ids(), is_contact=True) for user in users]


@router.get("/{user_id}", response_model=UserBrief)
def get_user_profile(user_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user or user.id == current_user.id:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    is_contact = (
        db.query(UserContact)
        .filter(UserContact.owner_user_id == current_user.id, UserContact.contact_user_id == user_id)
        .first()
        is not None
    )
    return user_brief(user, current_online_ids(), is_contact=is_contact)


@router.post("/{user_id}", response_model=UserBrief)
def add_contact(user_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target or target.id == current_user.id:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    existing = (
        db.query(UserContact)
        .filter(UserContact.owner_user_id == current_user.id, UserContact.contact_user_id == user_id)
        .first()
    )
    if not existing:
        db.add(UserContact(owner_user_id=current_user.id, contact_user_id=user_id))
        db.commit()
    return user_brief(target, current_online_ids(), is_contact=True)


@router.delete("/{user_id}", status_code=204)
def remove_contact(user_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = (
        db.query(UserContact)
        .filter(UserContact.owner_user_id == current_user.id, UserContact.contact_user_id == user_id)
        .first()
    )
    if row:
        db.delete(row)
        db.commit()
