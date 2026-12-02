"""Order endpoints with ownership checks and server-owned commercial fields."""

import logging
import math
import re
import secrets
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import CurrentUser, DatabaseSession, require_staff
from app.models.order import Order
from app.models.artwork import Artwork
from app.models.app_settings import AppSettings
from app.models.service import Service
from app.models.user import User
from app.repositories.order import OrderRepository
from app.schemas.order import OrderClientUpdate, OrderCreate, OrderQuote, OrderRead, OrderStaffUpdate

router = APIRouter(prefix="/orders", tags=["orders"])
audit = logging.getLogger("audit.orders")


def serialize(order: Order, session: Session):
    data = OrderRead.from_order(order)
    versions = data.get("artVersions") or []
    if not versions:
        return data
    stored_files = session.query(Artwork.id, Artwork.filename).filter(
        Artwork.order_id == order.id
    ).order_by(Artwork.id.asc()).all()
    by_filename: dict[str, list[int]] = {}
    for artwork_id, filename in stored_files:
        by_filename.setdefault(filename.casefold(), []).append(artwork_id)
    used_ids = {version.get("artworkId") for version in versions if version.get("artworkId") is not None}
    for version in versions:
        if version.get("artworkId") is not None:
            continue
        candidates = by_filename.get(str(version.get("filename", "")).casefold(), [])
        artwork_id = next((candidate for candidate in candidates if candidate not in used_ids), None)
        if artwork_id is not None:
            version["artworkId"] = artwork_id
            used_ids.add(artwork_id)
    return data


def reference_quantity(service: Service) -> int:
    """Quantity that `price_from` refers to: explicit referenceQuantity, else leading number in service.unit, else 1."""
    config = (service.requirements or {}).get("quantidade") or {}
    explicit = config.get("referenceQuantity")
    if explicit is not None:
        try:
            number = int(float(explicit))
            if number > 0:
                return number
        except (TypeError, ValueError):
            pass
    unit_text = (service.unit or "").strip()
    match = re.match(r"^(\d+(?:\.\d{3})*)\b", unit_text)
    if match:
        number = int(match.group(1).replace(".", ""))
        if number > 0:
            return number
    return 1


def calculate_price_breakdown(service: Service, specs: dict, pricing: dict | None = None) -> dict:
    """Calculate and return the base, margin, and final amount for an order."""
    pricing = pricing or {}
    markup_percentage = float(pricing.get("markupPercentage", 45))
    markup = 1 + markup_percentage / 100
    try:
        quantity_value = specs.get("quantidade", 1)
        quantity = int(quantity_value)
        if float(quantity_value) != quantity:
            raise ValueError
        if quantity < 1 or quantity > 100000:
            raise ValueError
        for dimension in ("largura", "altura"):
            if dimension in specs:
                value = float(specs[dimension])
                if not 0 < value <= 100000:
                    raise ValueError
        category = service.category.casefold()
        catalog_base = service.price_from * (quantity / reference_quantity(service))
        variants = (service.pricing or {}).get("variants") or []
        if variants:
            selected_variant = str(specs.get("variacao", ""))
            variant = next((item for item in variants if str(item.get("name", "")) == selected_variant), None)
            if not variant:
                raise ValueError
            consumption = float(variant.get("consumption", 0))
            unit_cost = float(variant.get("unitCost", 0))
            additional_cost = float(variant.get("additionalCost", 0))
            if consumption < 0 or unit_cost < 0 or additional_cost < 0:
                raise ValueError
            pre_margin_total = (consumption * unit_cost + additional_cost) * quantity
        elif ("comunica" in category or "banner" in category) and specs.get("largura") and specs.get("altura"):
            area = (float(specs["largura"]) / 100) * (float(specs["altura"]) / 100)
            pre_margin_total = max(catalog_base, area * float(pricing.get("squareMeterLonaRate", 38)) * quantity)
        elif "cart" in category or "folheto" in category:
            pre_margin_total = max(catalog_base, float(pricing.get("thousandCoucheRate", 48)) * quantity / 1000)
        else:
            pre_margin_total = catalog_base
        if "Verniz Localizado" in str(specs.get("acabamento", "")):
            pre_margin_total += float(pricing.get("uvVarnishFee", 35))
        total = pre_margin_total * markup
        if not all(isinstance(value, (str, int, float)) and len(str(value)) <= 200 for value in specs.values()):
            raise ValueError
        if not math.isfinite(total) or not math.isfinite(pre_margin_total):
            raise ValueError
        base_price = round(max(0.0, pre_margin_total), 2)
        final_price = round(max(0.0, total), 2)
        return {
            "basePrice": base_price,
            "markupPercentage": markup_percentage,
            "marginAmount": round(final_price - base_price, 2),
            "total": final_price,
        }
    except (TypeError, ValueError, OverflowError):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Especificacoes invalidas.") from None


def calculate_price(service: Service, specs: dict, pricing: dict | None = None) -> float:
    """Return only the final amount for callers that need a numeric price."""
    return calculate_price_breakdown(service, specs, pricing)["total"]


@router.get("")
def list_orders(session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    if current_user.role == "client":
        if not current_user.client_profile:
            return []
        orders = repo.list_by_client(current_user.client_profile.id)
    else:
        orders = repo.list()
    return [serialize(order, session) for order in orders]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, session: Session = DatabaseSession, current_user: User = CurrentUser):
    if current_user.role != "client" or not current_user.client_profile:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Apenas clientes podem criar pedidos.")
    service = session.get(Service, payload.service_id)
    if not service or service.inactive:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Serviço inválido.")
    pricing_row = session.get(AppSettings, 1)
    quotation = calculate_price_breakdown(service, payload.specs, pricing_row.values if pricing_row else None)
    order = Order(
        code=f"PRP-{secrets.token_hex(6).upper()}", client_id=current_user.client_profile.id,
        client_name=current_user.name, client_email=current_user.email,
        client_phone=current_user.phone or "", client_company=current_user.client_profile.name,
        service_id=service.id, service_name=service.name, status="EM_ANALISE",
        deadline=(date.today() + timedelta(days=service.delivery_days)).isoformat(),
        total_value=quotation["total"], specs=payload.specs, quotation=quotation, timeline=[{
            "step": "Pedido Criado", "author": current_user.name, "done": True,
        }], art_versions=[], observations=payload.observations,
    )
    return serialize(OrderRepository(session).create(order), session)


@router.post("/quote")
def quote_order(payload: OrderQuote, session: Session = DatabaseSession, current_user: User = CurrentUser):
    service = session.get(Service, payload.service_id)
    if not service or service.inactive:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Serviço inválido.")
    pricing_row = session.get(AppSettings, 1)
    return {"price": calculate_price(service, payload.specs, pricing_row.values if pricing_row else None)}


@router.post("/{order_id}/cancel")
def cancel_order(order_id: int, session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    order = repo.get(order_id)
    if (current_user.role != "client" or not current_user.client_profile or not order
            or order.client_id != current_user.client_profile.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if order.status in {"EM_PRODUCAO", "FINALIZADO", "CANCELADO"}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido não pode mais ser cancelado pelo portal.")
    order.status = "CANCELADO"
    if (order.payment or {}).get("status") == "PAGO":
        order.payment = {**order.payment, "status": "REEMBOLSO_PENDENTE"}
    order.timeline = [*(order.timeline or []), {
        "step": "Pedido cancelado pelo cliente", "date": datetime.utcnow().isoformat(),
        "author": current_user.name, "done": True,
    }]
    return serialize(repo.save(order), session)


@router.post("/{order_id}/payment/pix")
def request_pix_payment(order_id: int, session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    order = repo.get(order_id)
    if (current_user.role != "client" or not current_user.client_profile or not order
            or order.client_id != current_user.client_profile.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if order.status != "APROVADO":
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido não está disponível para pagamento.")
    if order.total_value <= 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "O orçamento ainda não tem um valor válido.")
    settings_row = session.get(AppSettings, 1)
    config = settings_row.values if settings_row else {}
    pix_key = str(config.get("pixKey", "")).strip()
    pix_name = str(config.get("pixRecipient", "")).strip()
    if not pix_key or not pix_name:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "A chave Pix ainda não foi configurada pela gráfica.")
    if (order.payment or {}).get("status") == "PAGO":
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido já está pago.")
    order.payment = {
        "method": "PIX", "status": "AGUARDANDO_CONFIRMACAO", "amount": round(order.total_value, 2),
        "pixKey": pix_key, "recipient": pix_name, "requestedAt": datetime.utcnow().isoformat(),
    }
    order.timeline = [*(order.timeline or []), {
        "step": "Pix solicitado; aguardando conferência da gráfica", "date": datetime.utcnow().isoformat(),
        "author": current_user.name, "done": True,
    }]
    return serialize(repo.save(order), session)


@router.post("/{order_id}/payment/confirm", dependencies=[Depends(require_staff)])
def confirm_pix_payment(order_id: int, session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    order = repo.get(order_id)
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if (order.payment or {}).get("status") != "AGUARDANDO_CONFIRMACAO":
        raise HTTPException(status.HTTP_409_CONFLICT, "Não existe Pix aguardando confirmação.")
    order.payment = {**(order.payment or {}), "status": "PAGO", "confirmedAt": datetime.utcnow().isoformat(), "confirmedBy": current_user.name}
    order.timeline = [*(order.timeline or []), {
        "step": "Pagamento Pix confirmado pela equipe", "date": datetime.utcnow().isoformat(),
        "author": current_user.name, "done": True,
    }]
    return serialize(repo.save(order), session)


@router.post("/quote")
def quote_order(payload: OrderQuote, session: Session = DatabaseSession, current_user: User = CurrentUser):
    service = session.get(Service, payload.service_id)
    if not service or service.inactive:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Serviço inválido.")
    pricing_row = session.get(AppSettings, 1)
    return {"price": calculate_price(service, payload.specs, pricing_row.values if pricing_row else None)}


@router.post("/{order_id}/corrections")
def submit_correction(order_id: int, payload: OrderClientUpdate,
                      session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    order = repo.get(order_id)
    if (current_user.role != "client" or not current_user.client_profile or not order
            or order.client_id != current_user.client_profile.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(order, key, value)
    if payload.art_versions is not None:
        order.status = "EM_ANALISE"
        order.timeline = [*(order.timeline or []), {
            "step": "Nova versão de arte enviada", "date": datetime.utcnow().isoformat(),
            "author": current_user.name, "done": True,
        }]
    return serialize(repo.save(order), session)


@router.patch("/{order_id}", dependencies=[Depends(require_staff)])
def update_order(order_id: int, payload: OrderStaffUpdate,
                 session: Session = DatabaseSession, current_user: User = CurrentUser):
    repo = OrderRepository(session)
    order = repo.get(order_id)
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    changes = payload.model_dump(exclude_unset=True)
    if "total_value" in changes and changes["total_value"] != order.total_value:
        if (order.payment or {}).get("status") == "PAGO":
            raise HTTPException(status.HTTP_409_CONFLICT, "Não altere o valor de um pedido já pago; registre o ajuste financeiro separadamente.")
        if (order.payment or {}).get("status") == "AGUARDANDO_CONFIRMACAO":
            order.payment = {}
    if changes.get("status") == "EM_PRODUCAO" and (order.payment or {}).get("status") != "PAGO":
        raise HTTPException(status.HTTP_409_CONFLICT, "Confirme o pagamento Pix antes de liberar o pedido para produção.")
    for key, value in changes.items():
        setattr(order, key, value)
    updated = repo.save(order)
    audit.info("order_updated actor_id=%s order_id=%s fields=%s", current_user.id, order.id, sorted(changes))
    return serialize(updated, session)
