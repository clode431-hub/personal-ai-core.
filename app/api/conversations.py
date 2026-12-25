import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.auth import get_db, get_current_user
from app.models.entities import User, Conversation, Message, Memory
from app.ai.service import generate_reply

router = APIRouter(prefix="/conversations", tags=["Conversations"])
log = logging.getLogger(__name__)


class ConversationCreate(BaseModel):
    title: str = Field(default="Новый диалог", min_length=1, max_length=255)


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=50000)


@router.post("")
def create_conversation(
    data: ConversationCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    conversation = Conversation(
        user_id=user.id,
        title=data.title,
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)

    return {
        "id": conversation.id,
        "title": conversation.title,
        "user_id": conversation.user_id,
    }


@router.get("")
def list_conversations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items = (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id)
        .order_by(Conversation.id.desc())
        .all()
    )

    return [
        {"id": item.id, "title": item.title}
        for item in items
    ]


@router.post("/{conversation_id}/messages")
def add_message(
    conversation_id: int,
    data: MessageCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id,
        )
        .first()
    )

    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    recent = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id, Message.user_id == user.id)
        .order_by(Message.id.desc())
        .limit(20)
        .all()
    )
    history = [(m.role, m.content) for m in reversed(recent)]
    memories = [
        row.content
        for row in db.query(Memory)
        .filter(Memory.user_id == user.id)
        .order_by(Memory.id.desc())
        .limit(500)
    ]

    try:
        answer = generate_reply(data.content, history, memories)
    except Exception:
        log.exception("Generation failed, conversation_id=%s", conversation.id)
        raise HTTPException(status_code=503, detail="AI model is temporarily unavailable")

    # Обе реплики сохраняются одной транзакцией: диалог не остаётся без ответа.
    message = Message(conversation_id=conversation.id, user_id=user.id,
                      role="user", content=data.content)
    assistant_message = Message(conversation_id=conversation.id, user_id=user.id,
                                role="assistant", content=answer)
    db.add_all([message, assistant_message])
    db.commit()
    db.refresh(message)
    db.refresh(assistant_message)

    return {
        "user_message": {"id": message.id, "role": message.role, "content": message.content},
        "assistant_message": {
            "id": assistant_message.id,
            "role": assistant_message.role,
            "content": assistant_message.content,
        },
    }


@router.get("/{conversation_id}/messages")
def list_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id,
        )
        .first()
    )

    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    messages = (
        db.query(Message)
        .filter(
            Message.conversation_id == conversation.id,
            Message.user_id == user.id,
        )
        .order_by(Message.id.asc())
        .all()
    )

    return [
        {"id": m.id, "role": m.role, "content": m.content}
        for m in messages
    ]
