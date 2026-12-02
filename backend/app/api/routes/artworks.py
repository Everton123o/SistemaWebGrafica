"""Order artwork upload and download endpoints."""

from datetime import datetime, timezone
from pathlib import PurePath
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.dependencies import CurrentUser, DatabaseSession
from app.models.artwork import Artwork
from app.models.order import Order
from app.models.user import User

router = APIRouter(prefix="/orders", tags=["artworks"])
MAX_ARTWORK_SIZE = 100 * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".cdr", ".ai", ".psd", ".png", ".jpg", ".jpeg", ".tif", ".tiff"}


def get_authorized_order(order_id: int, user: User, session: Session) -> Order:
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Pedido não encontrado.")
    if user.role == "client":
        if not user.client_profile or order.client_id != user.client_profile.id:
            raise HTTPException(404, "Pedido não encontrado.")
    elif user.role not in ("admin", "employee"):
        raise HTTPException(403, "Acesso restrito à equipe.")
    return order


@router.post("/{order_id}/artworks", status_code=status.HTTP_201_CREATED)
async def upload_artwork(order_id: int, file: UploadFile = File(...),
                         session: Session = DatabaseSession, user: User = CurrentUser):
    order = get_authorized_order(order_id, user, session)
    filename = PurePath(file.filename or "arte").name[:255]
    extension = PurePath(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(415, "Formato de arquivo não permitido.")
    contents = await file.read(MAX_ARTWORK_SIZE + 1)
    if not contents or len(contents) > MAX_ARTWORK_SIZE:
        raise HTTPException(413, "O arquivo deve ter entre 1 byte e 100 MB.")
    artwork = Artwork(order_id=order.id, filename=filename,
                      content_type=(file.content_type or "application/octet-stream")[:120],
                      size=len(contents), data=contents)
    session.add(artwork)
    versions = list(order.art_versions or [])
    version_number = max((int(item.get("version", 0)) for item in versions), default=0) + 1
    versions.append({
        "version": version_number, "artworkId": None, "filename": filename,
        "fileSize": f"{len(contents) / (1024 * 1024):.2f} MB",
        "uploadedAt": datetime.now(timezone.utc).isoformat(), "status": "EM_ANALISE",
    })
    order.art_versions = versions
    order.timeline = [*(order.timeline or []), {
        "step": f"Arquivo de arte enviado (v{version_number})",
        "date": datetime.now(timezone.utc).isoformat(), "author": user.name, "done": True,
    }]
    if user.role == "client":
        order.status = "EM_ANALISE"
    try:
        session.flush()
        versions[-1]["artworkId"] = artwork.id
        # Assign a fresh list so SQLAlchemy detects the JSON change and stores the ID.
        order.art_versions = [dict(version) for version in versions]
        session.commit()
        session.refresh(artwork)
    except Exception:
        session.rollback()
        raise HTTPException(500, "Não foi possível salvar o arquivo.") from None
    return {"id": artwork.id, "orderId": order.id, "filename": artwork.filename,
            "contentType": artwork.content_type, "size": artwork.size,
            "version": version_number, "status": "EM_ANALISE", "createdAt": artwork.created_at,
            "artVersion": versions[-1]}


@router.get("/{order_id}/artworks/{artwork_id}")
def download_artwork(order_id: int, artwork_id: int,
                     session: Session = DatabaseSession, user: User = CurrentUser):
    get_authorized_order(order_id, user, session)
    artwork = session.get(Artwork, artwork_id)
    if not artwork or artwork.order_id != order_id:
        raise HTTPException(404, "Arquivo não encontrado.")
    return Response(artwork.data, media_type=artwork.content_type,
                    headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(artwork.filename)}",
                             "X-Content-Type-Options": "nosniff"})
