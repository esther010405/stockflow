import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Category, Product, Shop, User
from app.security import hash_password


@pytest.fixture()
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, expire_on_commit=False)
    with Session() as session:
        session.add(Shop(name="Boutique test"))
        session.flush()
        session.add_all(
            [
                User(shop_id=1, email="admin@test.bj", full_name="Admin", role="admin",
                     hashed_password=hash_password("secret123")),
                User(shop_id=1, email="vendeur@test.bj", full_name="Vendeur", role="seller",
                     hashed_password=hash_password("secret123")),
                Category(shop_id=1, name="Épicerie"),
            ]
        )
        session.flush()
        session.add_all(
            [
                Product(shop_id=1, name="Riz 5 kg", sku="RIZ-5", category_id=1, price=3500, cost=3000, quantity=10),
                Product(shop_id=1, name="Sucre 1 kg", sku="SUC-1", category_id=1, price=900, cost=700, quantity=2),
            ]
        )
        session.commit()
        yield session


@pytest.fixture()
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _login(client, email):
    r = client.post("/auth/login", data={"username": email, "password": "secret123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def admin(client):
    return _login(client, "admin@test.bj")


@pytest.fixture()
def seller(client):
    return _login(client, "vendeur@test.bj")
