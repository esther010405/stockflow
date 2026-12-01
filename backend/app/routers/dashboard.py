from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import admin_only
from ..models import Product, Sale, SaleItem, User
from ..schemas import Dashboard, DailyRevenue, TopProduct

router = APIRouter(prefix="/dashboard", tags=["tableau de bord"])


@router.get("", response_model=Dashboard)
def dashboard(db: Session = Depends(get_db), user: User = Depends(admin_only)):
    mine = Sale.shop_id == user.shop_id
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    since = today - timedelta(days=29)

    revenue_today, sales_today = db.execute(
        select(func.coalesce(func.sum(Sale.total), 0), func.count(Sale.id)).where(
            mine, Sale.created_at >= today
        )
    ).one()

    revenue_30d, profit_30d = db.execute(
        select(
            func.coalesce(func.sum(SaleItem.quantity * SaleItem.unit_price), 0),
            func.coalesce(
                func.sum(SaleItem.quantity * (SaleItem.unit_price - SaleItem.unit_cost)), 0
            ),
        )
        .join(Sale)
        .where(mine, Sale.created_at >= since)
    ).one()

    day = func.date(Sale.created_at)
    rows = db.execute(
        select(day, func.sum(Sale.total), func.count(Sale.id))
        .where(mine, Sale.created_at >= since)
        .group_by(day)
    ).all()
    by_day = {str(d): (int(rev), int(n)) for d, rev, n in rows}
    daily = []
    for i in range(30):
        d = (since + timedelta(days=i)).date().isoformat()
        rev, n = by_day.get(d, (0, 0))
        daily.append(DailyRevenue(date=d, revenue=rev, sales=n))

    qty = func.sum(SaleItem.quantity)
    top = db.execute(
        select(
            Product.id,
            Product.name,
            qty,
            func.sum(SaleItem.quantity * SaleItem.unit_price),
        )
        .join(SaleItem, SaleItem.product_id == Product.id)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .where(mine, Sale.created_at >= since)
        .group_by(Product.id, Product.name)
        .order_by(qty.desc())
        .limit(5)
    ).all()

    active = (Product.shop_id == user.shop_id) & Product.is_active.is_(True)
    stock_value = db.scalar(
        select(func.coalesce(func.sum(Product.quantity * Product.cost), 0)).where(active)
    )
    low = db.scalar(
        select(func.count(Product.id)).where(active, Product.quantity <= Product.low_stock_threshold)
    )
    out = db.scalar(select(func.count(Product.id)).where(active, Product.quantity == 0))

    return Dashboard(
        revenue_today=int(revenue_today),
        sales_today=int(sales_today),
        revenue_30d=int(revenue_30d),
        profit_30d=int(profit_30d),
        stock_value=int(stock_value),
        low_stock_count=int(low),
        out_of_stock_count=int(out),
        daily=daily,
        top_products=[
            TopProduct(product_id=i, name=n, quantity=int(q), revenue=int(r)) for i, n, q, r in top
        ],
    )
