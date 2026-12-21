from sqlmodel import Session, SQLModel, create_engine, select

from app import crud
from app.core.config import settings
from app.models import User, UserCreate

engine = create_engine(
    str(settings.DATABASE_URL),
    echo=False,
    pool_pre_ping=True,
)


def init_db() -> None:
    # Ensure all SQLModel tables exist in Microsoft SQL Server
    SQLModel.metadata.create_all(engine)

    with Session(engine) as session:
        user = session.exec(
            select(User).where(User.email == settings.FIRST_SUPERUSER)
        ).first()
        if not user:
            user_in = UserCreate(
                email=settings.FIRST_SUPERUSER,
                password=settings.FIRST_SUPERUSER_PASSWORD,
                full_name="Minh Anh",
                is_superuser=True,
            )
            crud.create_user(session=session, user_create=user_in)
