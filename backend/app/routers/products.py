from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..deps import admin_only, current_user
from ..models import Category, Product, StockMovement, User
from ..schemas import (
    CategoryIn,
    CategoryOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
    RestockIn,
)

router = APIRouter(tags=["catalogue"])


# ---- Catégories ----
@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = select(Category).where(Category.shop_id == user.shop_id).order_by(Category.name)
    return db.scalars(query).all()


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(data: CategoryIn, db: Session = Depends(get_db), user: User = Depends(admin_only)):
    category = Category(shop_id=user.shop_id, name=data.name.strip())
    db.add(category)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette catégorie existe déjà")
    return category


# ---- Produits ----
def _check_category(db: Session, category_id: int | None, shop_id: int) -> None:
    if category_id is None:
        return
    category = db.get(Category, category_id)
    if not category or category.shop_id != shop_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Catégorie introuvable")


def _get_product(db: Session, product_id: int, shop_id: int) -> Product:
    product = db.scalar(
        select(Product).options(joinedload(Product.category)).where(Product.id == product_id)
    )
    if not product or not product.is_active or product.shop_id != shop_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Produit introuvable")
    return product


@router.get("/products", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None, max_length=80),
    category_id: int | None = None,
    low_stock: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    query = (
        select(Product)
        .options(joinedload(Product.category))
        .where(Product.shop_id == user.shop_id, Product.is_active.is_(True))
    )
    if search:
        like = f"%{search.strip()}%"
        query = query.where(Product.name.ilike(like) | Product.sku.ilike(like))
    if category_id:
        query = query.where(Product.category_id == category_id)
    if low_stock:
        query = query.where(Product.quantity <= Product.low_stock_threshold)
    return db.scalars(query.order_by(Product.name)).all()


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return _get_product(db, product_id, user.shop_id)


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    data: ProductCreate, db: Session = Depends(get_db), user: User = Depends(admin_only)
):
    _check_category(db, data.category_id, user.shop_id)
    product = Product(**data.model_dump(), shop_id=user.shop_id)
    db.add(product)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce code produit (SKU) existe déjà")
    if product.quantity:
        db.add(
            StockMovement(
                product_id=product.id, delta=product.quantity, reason="restock", user_id=user.id
            )
        )
    db.commit()
    return _get_product(db, product.id, user.shop_id)


@router.put("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(admin_only),
):
    product = _get_product(db, product_id, user.shop_id)
    _check_category(db, data.category_id, user.shop_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    db.commit()
    return _get_product(db, product_id, user.shop_id)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int, db: Session = Depends(get_db), user: User = Depends(admin_only)
):
    # Suppression logique : l'historique des ventes reste intact.
    product = _get_product(db, product_id, user.shop_id)
    product.is_active = False
    db.commit()


@router.post("/products/{product_id}/restock", response_model=ProductOut)
def restock(
    product_id: int,
    data: RestockIn,
    db: Session = Depends(get_db),
    user: User = Depends(admin_only),
):
    product = _get_product(db, product_id, user.shop_id)
    product.quantity += data.quantity
    db.add(
        StockMovement(
            product_id=product.id, delta=data.quantity, reason="restock", user_id=user.id
        )
    )
    db.commit()
    return _get_product(db, product_id, user.shop_id)
