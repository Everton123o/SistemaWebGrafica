import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.dependencies import database_session
from app.api.routes.settings import DEFAULTS
from app.core.database import Base
from app.core.security import settings
from app.main import create_app
from app.models.app_settings import AppSettings
from app.models.service import Service


def csrf_headers(client):
    return {"X-CSRF-Token": client.cookies.get("printpro_csrf", "")}


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setattr(settings, "jwt_secret", secrets.token_urlsafe(32))
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        app = create_app()
        app.dependency_overrides[database_session] = lambda: session
        with TestClient(app) as client:
            yield client, session
    engine.dispose()


def register_payload():
    return dict(
        name="Cliente Teste",
        email="cliente@example.com",
        password="senha-teste-123",
        personType="PF",
        document="529.982.247-25",
        company="",
        phone="",
        birthDate=None,
        address=dict(
            cep="01001-000",
            street="Rua Teste",
            number="10",
            complement="",
            district="Centro",
            city="Sao Paulo",
            state="SP",
        ),
    )


def create_banner_service(session: Session) -> Service:
    service = Service(
        name="Banner em Lona",
        slug="banner-em-lona",
        category="Comunicação Visual",
        description="Banner personalizado",
        price_from=50.0,
        unit="m2",
        delivery_days=3,
        image="",
        requirements={},
    )
    session.add(service)
    session.commit()
    session.refresh(service)
    return service


def test_quote_matches_order_total_and_reacts_to_settings(api):
    client, session = api
    register_response = client.post("/api/auth/register", json=register_payload())
    assert register_response.status_code == 201, register_response.text
    headers = csrf_headers(client)

    service = create_banner_service(session)
    specs = {"largura": 200, "altura": 100, "quantidade": 2}

    quote_response = client.post(
        "/api/orders/quote",
        json={"service_id": service.id, "specs": specs},
        headers=headers,
    )
    assert quote_response.status_code == 200, quote_response.text
    quoted_price = quote_response.json()["price"]

    order_response = client.post(
        "/api/orders",
        json={"service_id": service.id, "specs": specs, "observations": ""},
        headers=headers,
    )
    assert order_response.status_code == 201, order_response.text
    assert order_response.json()["totalValue"] == quoted_price

    session.add(AppSettings(id=1, values={**DEFAULTS, "markupPercentage": 100}))
    session.commit()

    updated_quote = client.post(
        "/api/orders/quote",
        json={"service_id": service.id, "specs": specs},
        headers=headers,
    )
    assert updated_quote.status_code == 200, updated_quote.text
    assert updated_quote.json()["price"] > quoted_price


def test_quote_uses_service_unit_and_exact_unit_price(api):
    client, session = api
    register_response = client.post("/api/auth/register", json=register_payload())
    assert register_response.status_code == 201, register_response.text
    headers = csrf_headers(client)

    placa_pix = Service(
        name="Placa Pix",
        slug="placa-pix",
        category="Folhetos",
        description="",
        price_from=5.0,
        unit="1",
        delivery_days=10,
        image="",
        requirements={"quantidade": {"type": "select", "options": ["100", "250", "500", "1000"]}},
    )
    folheto_100 = Service(
        name="Folheto 100",
        slug="folheto-100",
        category="Folhetos",
        description="",
        price_from=50.0,
        unit="100 unidades",
        delivery_days=5,
        image="",
        requirements={"quantidade": {"type": "select", "options": ["100", "250"]}},
    )
    adesivo_milheiro = Service(
        name="Adesivo Milheiro",
        slug="adesivo-milheiro",
        category="Rótulos & Adesivos",
        description="",
        price_from=80.0,
        unit="1.000 unidades",
        delivery_days=5,
        image="",
        requirements={"quantidade": {"type": "select", "options": ["500", "1000"]}},
    )
    session.add_all([placa_pix, folheto_100, adesivo_milheiro])
    session.commit()
    for svc in (placa_pix, folheto_100, adesivo_milheiro):
        session.refresh(svc)

    def quote(service_id, quantity):
        response = client.post(
            "/api/orders/quote",
            json={"service_id": service_id, "specs": {"quantidade": quantity}},
            headers=headers,
        )
        assert response.status_code == 200, response.text
        return response.json()["price"]

    assert quote(placa_pix.id, 1) == 5.0
    assert quote(placa_pix.id, 67) == 335.0
    assert quote(folheto_100.id, 100) == 50.0
    assert quote(folheto_100.id, 67) == 33.5
    assert quote(folheto_100.id, 10) == 5.0
    assert quote(adesivo_milheiro.id, 500) == 40.0


def test_quote_invalid_specs_returns_422_and_unauthenticated_returns_401(api):
    client, session = api
    service = create_banner_service(session)

    unauthenticated = client.post(
        "/api/orders/quote",
        json={"service_id": service.id, "specs": {"quantidade": 1}},
    )
    assert unauthenticated.status_code == 401

    register_response = client.post("/api/auth/register", json=register_payload())
    assert register_response.status_code == 201, register_response.text
    headers = csrf_headers(client)

    invalid_response = client.post(
        "/api/orders/quote",
        json={"service_id": service.id, "specs": {"quantidade": "abc"}},
        headers=headers,
    )
    assert invalid_response.status_code == 422
