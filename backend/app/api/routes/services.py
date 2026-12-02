"""Admin service catalog endpoints."""

import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import DatabaseSession, require_admin
from app.models.app_settings import AppSettings
from app.models.service import Service
from app.repositories.service import ServiceRepository
from app.schemas.service import ServiceRead, ServiceWrite

router = APIRouter(prefix="/services", tags=["services"])


def service_reference_quantity(service):
    config = (service.requirements or {}).get("quantidade") or {}
    try:
        explicit = int(float(config.get("referenceQuantity", 0)))
        if explicit > 0:
            return explicit
    except (TypeError, ValueError):
        pass
    match = re.match(r"^\s*(\d+(?:\.\d{3})*)\b", (service.unit or "").strip())
    return max(1, int(match.group(1).replace(".", ""))) if match else 1


def serialize(service, markup_percentage=45):
    data = ServiceRead.from_service(service)
    size_p = next(
        (variant for variant in (service.pricing or {}).get("variants", [])
         if str(variant.get("name", "")).strip().upper() == "P"),
        None,
    )
    if size_p:
        try:
            p_unit_cost = float(size_p.get("consumption", 0)) * float(size_p.get("unitCost", 0))
            p_unit_cost += float(size_p.get("additionalCost", 0))
            quantity = service_reference_quantity(service)
            data["priceFrom"] = round(p_unit_cost * quantity * (1 + float(markup_percentage) / 100), 2)
        except (TypeError, ValueError, OverflowError):
            pass
    return data


def current_markup(session):
    row = session.get(AppSettings, 1)
    return float((row.values if row else {}).get("markupPercentage", 45))


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "servico"


@router.get("")
def list_services(session: Session = DatabaseSession):
    markup = current_markup(session)
    return [serialize(item, markup) for item in ServiceRepository(session).list()]


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
def create_service(payload: ServiceWrite, session: Session = DatabaseSession):
    values = payload.to_model_dict()
    base, slug, number = slugify(payload.name), slugify(payload.name), 2
    while session.query(Service).filter(Service.slug == slug).first():
        slug, number = f"{base}-{number}", number + 1
    service = Service(**values, slug=slug)
    return serialize(ServiceRepository(session).create(service), current_markup(session))


@router.patch("/{service_id}", dependencies=[Depends(require_admin)])
def update_service(service_id: int, payload: ServiceWrite, session: Session = DatabaseSession):
    repository = ServiceRepository(session)
    service = repository.get(service_id)
    if not service:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Serviço não encontrado.")
    values = payload.to_model_dict()
    for key, value in values.items():
        setattr(service, key, value)
    service.slug = slugify(service.name)
    conflict = session.query(Service).filter(Service.slug == service.slug, Service.id != service.id).first()
    if conflict:
        service.slug = f"{service.slug}-{service.id}"
    return serialize(repository.save(service), current_markup(session))
