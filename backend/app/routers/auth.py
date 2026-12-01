from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import admin_only, current_user
from ..models import Category, Shop, User
from ..schemas import AccountIn, MemberStatusIn, RegisterIn, Token, UserOut
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

DEFAULT_CATEGORIES = ["Épicerie", "Boissons", "Hygiène", "Papeterie", "Autres"]


def _new_user(data: AccountIn, shop: Shop, role: str) -> User:
    return User(
        shop=shop,
        email=data.email.lower(),
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=role,
    )


def _save_user(db: Session, user: User) -> None:
    # La contrainte d'unicité sur l'email fait foi, même en cas d'inscriptions simultanées.
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Un compte existe déjà avec cet email")


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    """Crée une nouvelle boutique et le compte de son gérant."""
    shop = Shop(name=data.shop_name)
    user = _new_user(data, shop, "admin")
    _save_user(db, user)
    db.add_all(Category(shop_id=user.shop_id, name=name) for name in DEFAULT_CATEGORIES)
    db.commit()
    return Token(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.get("/team", response_model=list[UserOut])
def team(db: Session = Depends(get_db), admin: User = Depends(admin_only)):
    query = select(User).where(User.shop_id == admin.shop_id).order_by(User.id)
    return db.scalars(query).all()


@router.post("/team", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def add_seller(data: AccountIn, db: Session = Depends(get_db), admin: User = Depends(admin_only)):
    user = _new_user(data, admin.shop, "seller")
    _save_user(db, user)
    return user


@router.patch("/team/{user_id}", response_model=UserOut)
def set_member_status(
    user_id: int,
    data: MemberStatusIn,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_only),
):
    """Retire (ou rétablit) l'accès d'un vendeur de la boutique."""
    member = db.get(User, user_id)
    if not member or member.shop_id != admin.shop_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable")
    if member.role != "seller":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Seul un compte vendeur peut être désactivé")
    member.is_active = data.is_active
    db.commit()
    return member


@router.post("/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == form.username.lower()))
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email ou mot de passe incorrect")
    if not user.is_active:  # vérifié après le mot de passe pour ne rien révéler à un inconnu
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ce compte a été désactivé. Contactez la gestion de la boutique."
        )
    return Token(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user
