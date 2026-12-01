from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- Auth ----
class UserOut(ORM):
    id: int
    email: str
    full_name: str
    role: str
    shop_name: str
    is_active: bool


class MemberStatusIn(BaseModel):
    is_active: bool


class AccountIn(BaseModel):
    """Champs communs à tout nouveau compte."""

    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def bcrypt_limit(cls, value: str) -> str:
        if len(value.encode()) > 72:  # limite de bcrypt
            raise ValueError("Mot de passe trop long")
        return value


class RegisterIn(AccountIn):
    shop_name: str = Field(min_length=2, max_length=120)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Catégories ----
class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class CategoryOut(ORM):
    id: int
    name: str


# ---- Produits ----
class ProductBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    sku: str = Field(min_length=2, max_length=40)
    category_id: int | None = None
    price: int = Field(ge=0)
    cost: int = Field(ge=0, default=0)
    low_stock_threshold: int = Field(ge=0, default=5)


class ProductCreate(ProductBase):
    quantity: int = Field(ge=0, default=0)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category_id: int | None = None
    price: int | None = Field(default=None, ge=0)
    cost: int | None = Field(default=None, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=0)


class ProductOut(ORM):
    id: int
    name: str
    sku: str
    category_id: int | None
    category: CategoryOut | None
    price: int
    cost: int
    quantity: int
    low_stock_threshold: int
    is_active: bool


class RestockIn(BaseModel):
    quantity: int = Field(gt=0)


# ---- Ventes ----
class SaleItemIn(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class SaleCreate(BaseModel):
    items: list[SaleItemIn] = Field(min_length=1)
    payment_method: Literal["cash", "mobile_money", "card"] = "cash"


class SaleItemOut(ORM):
    product_id: int
    quantity: int
    unit_price: int
    product: ProductOut


class SaleOut(ORM):
    id: int
    total: int
    payment_method: str
    created_at: datetime
    seller: UserOut
    items: list[SaleItemOut]

    @field_validator("created_at")
    @classmethod
    def as_utc(cls, value: datetime) -> datetime:
        # SQLite ne conserve pas le fuseau : les dates sont stockées en UTC.
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


# ---- Dashboard ----
class DailyRevenue(BaseModel):
    date: str
    revenue: int
    sales: int


class TopProduct(BaseModel):
    product_id: int
    name: str
    quantity: int
    revenue: int


class Dashboard(BaseModel):
    revenue_today: int
    sales_today: int
    revenue_30d: int
    profit_30d: int
    stock_value: int
    low_stock_count: int
    out_of_stock_count: int
    daily: list[DailyRevenue]
    top_products: list[TopProduct]
