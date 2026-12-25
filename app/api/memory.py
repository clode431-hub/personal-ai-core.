from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.auth import get_db, get_current_user
from app.models.entities import User, Memory

router = APIRouter(prefix="/memory", tags=["Personal Memory"])


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=20000)
    memory_type: str = Field(default="general", min_length=1, max_length=50)


@router.post("")
def create_memory(
    data: MemoryCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    item = Memory(
        user_id=user.id,
        content=data.content,
        memory_type=data.memory_type,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    return {
        "id": item.id,
        "memory_type": item.memory_type,
        "content": item.content,
    }


@router.get("")
def list_memories(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items = (
        db.query(Memory)
        .filter(Memory.user_id == user.id)
        .order_by(Memory.id.desc())
        .all()
    )

    return [
        {
            "id": item.id,
            "memory_type": item.memory_type,
            "content": item.content,
        }
        for item in items
    ]


@router.delete("/{memory_id}")
def delete_memory(
    memory_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    item = (
        db.query(Memory)
        .filter(
            Memory.id == memory_id,
            Memory.user_id == user.id,
        )
        .first()
    )

    if not item:
        raise HTTPException(status_code=404, detail="Memory not found")

    db.delete(item)
    db.commit()

    return {"status": "deleted", "id": memory_id}
