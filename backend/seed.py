from sqlalchemy.orm import Session

from .auth import hash_password
from .message_crypto import encrypt_message_body
from .models import Chat, ChatFolder, ChatMember, GroupChatMeta, Message, User, UserChatState, UserContact


def seed_contacts(db: Session, owner: User) -> None:
    for user in db.query(User).filter(User.id != owner.id).order_by(User.id).limit(6):
        exists = (
            db.query(UserContact)
            .filter(UserContact.owner_user_id == owner.id, UserContact.contact_user_id == user.id)
            .first()
        )
        if not exists:
            db.add(UserContact(owner_user_id=owner.id, contact_user_id=user.id))


def seed_demo(db: Session) -> None:
    demo_users = [
        ("nikon_dev", "+79000000001", "Никита Орлов", "Проектирую интерфейс мессенджера", "НО", "avatar-blue"),
        ("alisa_art", "+79000000002", "Алиса", "На связи", "А", "avatar-blue"),
        ("max_code", "+79000000003", "Максим", "Вернусь вечером", "М", "avatar-slate"),
        ("sofia_pm", "+79000000004", "София", "Собираю требования", "С", "avatar-indigo"),
        ("egor_design", "+79000000005", "Егор", "В отпуске", "Е", "avatar-stone"),
        ("anna_test", "+79000000006", "Анна", "Пишу конспект", "А", "avatar-blue"),
        ("ivan_web", "+79000000007", "Иван", "Делаю backend", "И", "avatar-slate"),
        ("maria_db", "+79000000008", "Мария", "Проверяю базу", "М", "avatar-indigo"),
        ("pavel_api", "+79000000009", "Павел", "На паре", "П", "avatar-stone"),
        ("dasha_ui", "+79000000010", "Дарья", "Рисую UI", "Д", "avatar-blue"),
        ("roman_ops", "+79000000011", "Роман", "Настраиваю MAMP", "Р", "avatar-slate"),
        ("olga_qa", "+79000000012", "Ольга", "Тестирую чат", "О", "avatar-indigo"),
        ("kirill_js", "+79000000013", "Кирилл", "Чиню frontend", "К", "avatar-stone"),
        ("lena_pm", "+79000000014", "Елена", "Собираю задачи", "Е", "avatar-blue"),
        ("denis_dev", "+79000000015", "Денис", "Пишу SQL", "Д", "avatar-slate"),
        ("vera_doc", "+79000000016", "Вера", "Оформляю отчет", "В", "avatar-indigo"),
        ("timur_net", "+79000000017", "Тимур", "Проверяю сокеты", "Т", "avatar-stone"),
        ("nataly_ai", "+79000000018", "Наталья", "Готовлю демо", "Н", "avatar-blue"),
        ("artem_py", "+79000000019", "Артем", "Запускаю FastAPI", "А", "avatar-slate"),
        ("ksenia_css", "+79000000020", "Ксения", "Правлю Tailwind", "К", "avatar-indigo"),
    ]

    users = []
    for login, phone, display_name, status, initials, color in demo_users:
        user = db.query(User).filter(User.login == login).first()
        if not user:
            user = User(
                login=login,
                phone=phone,
                password_hash=hash_password("demo1234"),
                display_name=display_name,
                status_text=status,
                avatar_initials=initials,
                avatar_color=color,
            )
            db.add(user)
        elif not user.phone:
            user.phone = phone
        users.append(user)
    db.flush()
    seed_contacts(db, users[0])

    if db.query(Chat).first():
        db.commit()
        return

    folders = [
        ChatFolder(user_id=users[0].id, name="Работа", sort_order=1),
        ChatFolder(user_id=users[0].id, name="Учеба", sort_order=2),
        ChatFolder(user_id=users[0].id, name="Друзья", sort_order=3),
    ]
    db.add_all(folders)
    db.flush()
    folder_map = {folder.name: folder for folder in folders}

    direct = Chat(type="direct")
    simple = Chat(type="group")
    complex_chat = Chat(type="group")
    archived = Chat(type="direct")
    db.add_all([direct, simple, complex_chat, archived])
    db.flush()

    db.add_all([
        ChatMember(chat_id=direct.id, user_id=users[0].id, role=None),
        ChatMember(chat_id=direct.id, user_id=users[1].id, role=None),
        ChatMember(chat_id=archived.id, user_id=users[0].id, role=None),
        ChatMember(chat_id=archived.id, user_id=users[2].id, role=None),
    ])

    for user in users:
        db.add(ChatMember(chat_id=simple.id, user_id=user.id, role="member"))

    db.add_all([
        ChatMember(chat_id=complex_chat.id, user_id=users[0].id, role="admin"),
        ChatMember(chat_id=complex_chat.id, user_id=users[3].id, role="moderator"),
        ChatMember(chat_id=complex_chat.id, user_id=users[1].id, role="member"),
        ChatMember(chat_id=complex_chat.id, user_id=users[2].id, role="member"),
    ])

    db.add_all([
        GroupChatMeta(chat_id=simple.id, kind="simple", title="Команда курса", description="Быстрые обсуждения без распределения ролей", avatar_initials="КК", avatar_color="avatar-indigo", creator_user_id=users[0].id),
        GroupChatMeta(chat_id=complex_chat.id, kind="complex", title="Product Lab", description="Роли, модерация и согласование релизов", avatar_initials="PL", avatar_color="avatar-blue", creator_user_id=users[0].id),
    ])

    db.add_all([
        UserChatState(user_id=users[0].id, chat_id=direct.id, folder_id=folder_map["Работа"].id, archived=False, pin_order=1),
        UserChatState(user_id=users[0].id, chat_id=simple.id, folder_id=folder_map["Учеба"].id, archived=False, pin_order=2),
        UserChatState(user_id=users[0].id, chat_id=complex_chat.id, folder_id=folder_map["Работа"].id, archived=False, pin_order=None),
        UserChatState(user_id=users[0].id, chat_id=archived.id, folder_id=folder_map["Друзья"].id, archived=True, pin_order=None),
    ])
    extra_states = [
        (users[1], direct),
        (users[1], simple),
        (users[1], complex_chat),
        (users[2], archived),
        (users[2], simple),
        (users[2], complex_chat),
        (users[3], simple),
        (users[3], complex_chat),
        (users[4], simple),
    ]
    for user, chat in extra_states:
        db.add(UserChatState(user_id=user.id, chat_id=chat.id))

    enc = encrypt_message_body
    db.add_all([
        Message(chat_id=direct.id, sender_id=users[1].id, body_text=enc("Привет! Посмотришь макет списка чатов?")),
        Message(chat_id=direct.id, sender_id=users[0].id, body_text=enc("Да, выглядит близко к Telegram. Я добавлю папки и архив.")),
        Message(chat_id=direct.id, sender_id=users[1].id, body_text=enc("Отлично, еще нужен индикатор прочитано.")),
        Message(chat_id=simple.id, sender_id=users[2].id, body_text=enc("В простом чате все могут менять описание и участников.")),
        Message(chat_id=simple.id, sender_id=users[3].id, body_text=enc("Добавила Егора в список участников.")),
        Message(chat_id=simple.id, sender_id=users[0].id, body_text=enc("Оставлю кнопки модерации прямо в панели информации.")),
        Message(chat_id=complex_chat.id, sender_id=users[3].id, body_text=enc("Я как модератор могу добавлять людей и редактировать чат.")),
        Message(chat_id=complex_chat.id, sender_id=users[0].id, body_text=enc("А администратор еще назначает и снимает модераторов.")),
        Message(chat_id=complex_chat.id, sender_id=users[1].id, body_text=enc("Участникам оставляем только обычную переписку.")),
        Message(chat_id=archived.id, sender_id=users[2].id, body_text=enc("Заархивируй этот чат для демонстрации.")),
        Message(chat_id=archived.id, sender_id=users[0].id, body_text=enc("Готово, его видно в разделе Архив.")),
    ])
    db.commit()
