import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.dependencies import database_session
from app.api.routes.settings import DEFAULTS
from app.core.database import Base
from app.core.security import hash_password, settings
from app.main import create_app
from app.models.client import Client
from app.models.service import Service
from app.models.user import User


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


def register_payload(email="cliente@example.com", document="529.982.247-25"):
    return dict(
        name="Cliente Teste",
        email=email,
        password="senha-teste-123",
        personType="PF",
        document=document,
        company="",
        phone="(82) 99999-0000",
        birthDate=None,
        address=dict(
            cep="01001-000",
            street="Rua Teste",
            number="10",
            complement="",
            district="Centro",
            city="Delmiro Gouveia",
            state="AL",
        ),
    )


def test_settings_get_defaults_and_admin_put(api):
    client, session = api

    initial = client.get("/api/settings")
    assert initial.status_code == 200
    assert initial.json()["markupPercentage"] == DEFAULTS["markupPercentage"]

    assert client.post("/api/auth/register", json=register_payload()).status_code == 201
    forbidden = client.put("/api/settings", json=DEFAULTS, headers=csrf_headers(client))
    assert forbidden.status_code == 403

    user = session.scalar(select(User))
    user.role = "admin"
    session.commit()

    updated_payload = {**DEFAULTS, "markupPercentage": 60, "uvVarnishFee": 42.5}
    saved = client.put("/api/settings", json=updated_payload, headers=csrf_headers(client))
    assert saved.status_code == 200, saved.text
    assert saved.json()["markupPercentage"] == 60
    assert saved.json()["uvVarnishFee"] == 42.5

    refetched = client.get("/api/settings")
    assert refetched.status_code == 200
    assert refetched.json()["markupPercentage"] == 60
    assert refetched.json()["uvVarnishFee"] == 42.5


def test_patch_client_updates_linked_user_email_and_phone(api):
    client, session = api

    assert client.post("/api/auth/register", json=register_payload()).status_code == 201
    client_profile = session.scalar(select(Client))
    linked_user = session.get(User, client_profile.user_id)
    assert linked_user is not None

    admin = User(
        name="Admin",
        email="admin@example.com",
        password_hash=hash_password("senha-admin-123"),
        role="admin",
        is_active=True,
    )
    session.add(admin)
    session.commit()

    login_res = client.post("/api/auth/login", json={"email": "admin@example.com", "password": "senha-admin-123"})
    assert login_res.status_code == 200, login_res.text

    patch_res = client.patch(
        f"/api/clients/{client_profile.id}",
        json={
            "name": "Cliente Atualizado",
            "phone": "(82) 98888-7777",
            "email": "novo@example.com",
            "address": "Rua Nova, 99 - Centro",
        },
        headers=csrf_headers(client),
    )
    assert patch_res.status_code == 200, patch_res.text
    data = patch_res.json()
    assert data["name"] == "Cliente Atualizado"
    assert data["email"] == "novo@example.com"
    assert data["phone"] == "(82) 98888-7777"

    session.refresh(linked_user)
    assert linked_user.email == "novo@example.com"
    assert linked_user.phone == "(82) 98888-7777"


def test_order_artwork_upload_download_review_and_client_correction(api):
    client, session = api

    assert client.post("/api/auth/register", json=register_payload()).status_code == 201
    client_headers = csrf_headers(client)

    service = Service(
        name="Placa Pix",
        slug="placa-pix-int",
        category="Folhetos",
        description="",
        price_from=5.0,
        unit="1",
        delivery_days=10,
        image="",
        requirements={"quantidade": {"type": "select", "options": ["100", "250"]}},
    )
    employee = User(
        name="Operador",
        email="operador@example.com",
        password_hash=hash_password("senha-op-123"),
        role="employee",
        is_active=True,
    )
    session.add_all([service, employee])
    session.commit()
    session.refresh(service)

    order_res = client.post(
        "/api/orders",
        json={"service_id": service.id, "specs": {"quantidade": 1}, "observations": ""},
        headers=client_headers,
    )
    assert order_res.status_code == 201, order_res.text
    order = order_res.json()
    assert order["totalValue"] == 5.0
    db_id = order["id"]

    invalid_upload = client.post(
        f"/api/orders/{db_id}/artworks",
        files={"file": ("virus.exe", b"MZ", "application/octet-stream")},
        headers=client_headers,
    )
    assert invalid_upload.status_code == 415

    pdf_bytes = b"%PDF-1.4\n%fake artwork content"
    upload_res = client.post(
        f"/api/orders/{db_id}/artworks",
        files={"file": ("arte_v1.pdf", pdf_bytes, "application/pdf")},
        headers=client_headers,
    )
    assert upload_res.status_code == 201, upload_res.text
    uploaded = upload_res.json()
    assert uploaded["artVersion"]["artworkId"] == uploaded["id"]

    download_res = client.get(f"/api/orders/{db_id}/artworks/{uploaded['id']}")
    assert download_res.status_code == 200
    assert download_res.content == pdf_bytes

    assert client.post("/api/auth/login", json={"email": "operador@example.com", "password": "senha-op-123"}).status_code == 200
    staff_headers = csrf_headers(client)

    rejected_versions = [
        {
            **uploaded["artVersion"],
            "status": "REPROVADA",
            "rejectionReason": "Resolução baixa",
            "correctionNote": "Enviar em 300 DPI",
        }
    ]
    patch_res = client.patch(
        f"/api/orders/{db_id}",
        json={"status": "AGUARDANDO_CORRECAO", "art_versions": rejected_versions},
        headers=staff_headers,
    )
    assert patch_res.status_code == 200, patch_res.text

    listed = client.get("/api/orders").json()
    assert len(listed) == 1
    assert listed[0]["status"] == "AGUARDANDO_CORRECAO"
    assert listed[0]["artVersions"][0]["status"] == "REPROVADA"
    assert listed[0]["artVersions"][0]["rejectionReason"] == "Resolução baixa"

    assert client.post("/api/auth/login", json={"email": "cliente@example.com", "password": "senha-teste-123"}).status_code == 200
    client_headers = csrf_headers(client)

    v2_bytes = b"%PDF-1.4\n%fixed artwork v2"
    upload_v2 = client.post(
        f"/api/orders/{db_id}/artworks",
        files={"file": ("arte_v2.pdf", v2_bytes, "application/pdf")},
        headers=client_headers,
    )
    assert upload_v2.status_code == 201, upload_v2.text
    v2_meta = upload_v2.json()["artVersion"]

    correction_res = client.post(
        f"/api/orders/{db_id}/corrections",
        json={
            "art_versions": [*rejected_versions, {**v2_meta, "clientCorrectionNote": "Corrigido em 300 DPI"}],
            "observations": "Corrigido em 300 DPI",
        },
        headers=client_headers,
    )
    assert correction_res.status_code == 200, correction_res.text
    corrected = correction_res.json()
    assert corrected["status"] == "EM_ANALISE"
    assert len(corrected["artVersions"]) == 2
    assert corrected["artVersions"][1]["clientCorrectionNote"] == "Corrigido em 300 DPI"
