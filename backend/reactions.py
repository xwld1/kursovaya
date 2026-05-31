from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import MessageLike

VALID_REACTIONS = frozenset({"like", "dislike", "heart"})


def toggle_message_reaction(db: Session, message_id: int, user_id: int, reaction: str) -> None:
    if reaction not in VALID_REACTIONS:
        raise HTTPException(status_code=400, detail="Некорректная реакция")

    row = db.get(MessageLike, {"message_id": message_id, "user_id": user_id})
    if row and row.reaction == reaction:
        db.delete(row)
    elif row:
        row.reaction = reaction
    else:
        db.add(MessageLike(message_id=message_id, user_id=user_id, reaction=reaction))


def reaction_summary(db: Session, message_id: int, user_id: int) -> tuple[dict[str, int], str | None]:
    counts = {"like": 0, "dislike": 0, "heart": 0}
    my_reaction = None
    rows = db.query(MessageLike).filter(MessageLike.message_id == message_id).all()
    for row in rows:
        if row.reaction in counts:
            counts[row.reaction] += 1
        if row.user_id == user_id:
            my_reaction = row.reaction
    return counts, my_reaction
