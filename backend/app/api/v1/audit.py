from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from uuid import UUID

from app.core.database import get_db
from app.core.security import require_role
from app.models.purchase import AuditLog

router = APIRouter(prefix="/audit", tags=["Аудит"])

ACTION_LABELS = {
    "create_sale":          "Продажа",
    "cancel_sale":          "Отмена продажи",
    "create_purchase":      "Закупка",
    "mark_obligation_paid": "Оплата обязательства",
    "login":                "Вход в систему",
}

class AuditResponse(BaseModel):
    id: UUID
    created_at: datetime
    action: str
    action_label: str
    entity: str
    entity_id: Optional[str]
    details: Optional[str]
    user_name: str

    model_config = {"from_attributes": True}


@router.get("", response_model=list[AuditResponse])
async def list_audit(
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    result = await db.execute(
        select(AuditLog)
        .options(selectinload(AuditLog.user))
        .order_by(desc(AuditLog.created_at))
        .limit(limit).offset(offset)
    )
    logs = result.scalars().all()

    return [
        AuditResponse(
            id=log.id,
            created_at=log.created_at,
            action=log.action,
            action_label=ACTION_LABELS.get(log.action, log.action),
            entity=log.entity,
            entity_id=log.entity_id,
            details=log.details,
            user_name=log.user.name if log.user else "Система",
        )
        for log in logs
    ]
