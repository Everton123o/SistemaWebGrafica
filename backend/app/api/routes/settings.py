"""Administrator-managed application settings."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.api.dependencies import DatabaseSession, require_admin
from app.models.app_settings import AppSettings

router = APIRouter(prefix="/settings", tags=["settings"])

DEFAULTS = {
    "markupPercentage": 45,
    "squareMeterLonaRate": 38.0,
    "thousandCoucheRate": 48.0,
    "uvVarnishFee": 35.0,
    "minUrgencyHours": 24,
    "freeFileCheck": True,
    "storeAddress": "Delmiro Gouveia - AL",
    "whatsappNumber": "(82) 99999-9999",
    "contactEmail": "atendimento@printpro.com.br",
    "pixKey": "",
    "pixRecipient": "",
}


class SettingsWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")
    markupPercentage: float = Field(ge=0, le=1000)
    squareMeterLonaRate: float = Field(ge=0)
    thousandCoucheRate: float = Field(ge=0)
    uvVarnishFee: float = Field(ge=0)
    minUrgencyHours: int = Field(ge=0, le=8760)
    freeFileCheck: bool
    storeAddress: str = Field(max_length=255)
    whatsappNumber: str = Field(max_length=30)
    contactEmail: str = Field(max_length=255)
    pixKey: str = Field(default="", max_length=200)
    pixRecipient: str = Field(default="", max_length=100)


@router.get("")
def get_settings(session: Session = DatabaseSession):
    row = session.get(AppSettings, 1)
    return {**DEFAULTS, **(row.values if row else {})}


@router.put("", dependencies=[Depends(require_admin)])
def put_settings(payload: SettingsWrite, session: Session = DatabaseSession):
    row = session.get(AppSettings, 1)
    if row is None:
        row = AppSettings(id=1, values=payload.model_dump())
        session.add(row)
    else:
        row.values = payload.model_dump()
    try:
        session.commit()
        session.refresh(row)
    except Exception:
        session.rollback()
        raise HTTPException(500, "Não foi possível salvar as configurações.") from None
    return {**DEFAULTS, **row.values}
