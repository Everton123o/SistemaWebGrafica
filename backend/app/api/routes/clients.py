"""Client endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import DatabaseSession, require_staff
from app.schemas.client import ClientCreate, ClientRead, ClientUpdate
from app.models.user import User
from app.services.client import ClientService

router = APIRouter(prefix="/clients", tags=["clients"], dependencies=[Depends(require_staff)])


@router.post("", response_model=ClientRead, status_code=status.HTTP_201_CREATED)
def create_client(payload: ClientCreate, session: Session = DatabaseSession) -> ClientRead:
    try:
        return ClientService(session).create(payload)
    except ValueError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error


@router.patch("/{client_id}", response_model=ClientRead)
def update_client(client_id: int, payload: ClientUpdate, session: Session = DatabaseSession,
                  user=Depends(require_staff)) -> ClientRead:
    repository = ClientService(session).repository
    client = repository.get_by_id(client_id)
    if not client:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cliente não encontrado.")
    changes = payload.model_dump(exclude_unset=True)
    if "cpf_cnpj" in changes and repository.get_by_document(changes["cpf_cnpj"]):
        existing = repository.get_by_document(changes["cpf_cnpj"])
        if existing.id != client.id:
            raise HTTPException(status.HTTP_409_CONFLICT, "CPF/CNPJ já cadastrado.")
    linked_user = session.get(User, client.user_id) if client.user_id else None
    if linked_user and "email" in changes:
        email_owner = session.query(User).filter(User.email == changes["email"], User.id != linked_user.id).first()
        if email_owner:
            raise HTTPException(status.HTTP_409_CONFLICT, "Já existe um usuário com este e-mail.")
    for field, value in changes.items():
        setattr(client, field, value)
    if linked_user:
        for field in ("email", "phone"):
            if field in changes:
                setattr(linked_user, field, changes[field])
    try:
        session.commit()
        session.refresh(client)
    except IntegrityError:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Não foi possível atualizar o cliente.") from None
    result = ClientRead.model_validate(client)
    if user.role != "admin":
        result.cpf_cnpj = "***" + result.cpf_cnpj[-4:]
    return result


@router.get("", response_model=list[ClientRead])
def list_clients(session: Session = DatabaseSession, offset: int = Query(0, ge=0),
                 limit: int = Query(50, ge=1, le=100), user=Depends(require_staff)) -> list[ClientRead]:
    clients = ClientService(session).repository.list(limit=limit, offset=offset)
    result = [ClientRead.model_validate(client) for client in clients]
    if user.role != "admin":
        for item in result:
            item.cpf_cnpj = "***" + item.cpf_cnpj[-4:]
    return result
