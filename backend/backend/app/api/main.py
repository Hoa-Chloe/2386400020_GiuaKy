from fastapi import APIRouter

from app.api.routes import exams, login, student, users, utils

api_router = APIRouter()
api_router.include_router(login.router)
api_router.include_router(users.router)
api_router.include_router(utils.router)
api_router.include_router(exams.router)
api_router.include_router(student.router)
