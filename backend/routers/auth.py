from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import authenticate_user, create_access_token, get_current_user, hash_password
from ..database import get_db
from ..models import ChatFolder, User
from ..schemas import LoginIn, RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    login = data.login.strip()
    if len(login) < 3:
        raise HTTPException(status_code=400, detail="Логин должен быть не короче 3 символов")

    exists = db.query(User).filter(User.login == login).first()
    if exists:
        raise HTTPException(status_code=409, detail="Пользователь уже существует")
    phone = data.phone.strip()
    if len(phone) < 6:
        raise HTTPException(status_code=400, detail="Телефон обязателен")
    exists = db.query(User).filter(or_(User.login == login, User.phone == phone)).first()
    if exists:
        raise HTTPException(status_code=409, detail="Логин или телефон уже занят")

    display_name = data.display_name or login
    user = User(
        login=login,
        phone=phone,
        password_hash=hash_password(data.password),
        display_name=display_name,
        status_text="Новый пользователь Курсача",
        avatar_initials=display_name[:2].upper(),
        avatar_color="avatar-blue",
    )
    db.add(user)
    db.flush()
    db.add_all([
        ChatFolder(user_id=user.id, name="Работа", sort_order=1),
        ChatFolder(user_id=user.id, name="Учеба", sort_order=2),
        ChatFolder(user_id=user.id, name="Друзья", sort_order=3),
    ])
    db.commit()
    db.refresh(user)
    return TokenOut(access_token=create_access_token(user))


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    login_value = data.login.strip() if data.login else None
    phone_value = data.phone.strip() if data.phone else None
    if not login_value and not phone_value:
        raise HTTPException(status_code=400, detail="Укажите логин или телефон")
    if login_value and phone_value:
        raise HTTPException(status_code=400, detail="Укажите только логин или только телефон")

    user = authenticate_user(db, data.password, login=login_value, phone=phone_value)
    if not user:
        detail = "Неверный телефон или пароль" if phone_value else "Неверный логин или пароль"
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)
    return TokenOut(access_token=create_access_token(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user
