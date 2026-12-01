from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..deps import current_user
from ..models import Product, Sale, SaleItem, StockMovement, User
from ..schemas import SaleCreate, SaleOut

router = APIRouter(prefix="/sales", tags=["ventes"])

_load = (
    joinedload(Sale.seller),
    joinedload(Sale.items).joinedload(SaleItem.product).joinedload(Product.category),
)


@router.post("", response_model=SaleOut, status_code=status.HTTP_201_CREATED)
def create_sale(data: SaleCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    # Fusionne les lignes qui référencent le même produit.
    wanted = Counter()
    for item in data.items:
        wanted[item.product_id] += item.quantity

    products = {
        p.id: p
        for p in db.scalars(
            select(Product).where(
                Product.id.in_(wanted),
                Product.shop_id == user.shop_id,
                Product.is_active.is_(True),
            )
        )
    }
    missing = set(wanted) - set(products)
    if missing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Produit(s) introuvable(s) : {sorted(missing)}")

    sale = Sale(shop_id=user.shop_id, seller_id=user.id, total=0, payment_method=data.payment_method)
    for product_id, qty in wanted.items():
        product = products[product_id]
        # Décrément conditionnel : empêche de passer sous zéro même avec des ventes simultanées.
        result = db.execute(
            update(Product)
            .where(Product.id == product_id, Product.quantity >= qty)
            .values(quantity=Product.quantity - qty)
        )
        if result.rowcount == 0:
            db.rollback()
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Stock insuffisant pour « {product.name} » (demandé : {qty})",
            )
        sale.items.append(
            SaleItem(
                product_id=product_id,
                quantity=qty,
                unit_price=product.price,
                unit_cost=product.cost,
            )
        )
        sale.total += product.price * qty
        db.add(StockMovement(product_id=product_id, delta=-qty, reason="sale", user_id=user.id))

    db.add(sale)
    db.commit()
    return db.scalar(select(Sale).options(*_load).where(Sale.id == sale.id))


@router.get("", response_model=list[SaleOut])
def list_sales(
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    query = (
        select(Sale)
        .options(*_load)
        .where(Sale.shop_id == user.shop_id)
        .order_by(Sale.created_at.desc())
    )
    if user.role != "admin":  # un vendeur ne voit que ses propres ventes
        query = query.where(Sale.seller_id == user.id)
    return db.scalars(query.limit(min(limit, 200)).offset(offset)).unique().all()
