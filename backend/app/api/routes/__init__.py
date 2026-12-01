"""API route aggregation."""

from fastapi import APIRouter

from app.api.routes.clients import router as clients_router
from app.api.routes.users import router as users_router
from app.api.routes.auth import router as auth_router
from app.api.routes.services import router as services_router
from app.api.routes.orders import router as orders_router
from app.api.routes.settings import router as settings_router
from app.api.routes.artworks import router as artworks_router

router = APIRouter()
router.include_router(users_router)
router.include_router(clients_router)
router.include_router(auth_router)
router.include_router(services_router)
router.include_router(orders_router)
router.include_router(settings_router)
router.include_router(artworks_router)
