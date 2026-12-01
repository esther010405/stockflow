"""Remplit la base avec des données de démonstration réalistes (FCFA).

Usage :  python -m app.seed
"""
import random
from datetime import datetime, timedelta, timezone

from .database import Base, SessionLocal, engine
from .models import Category, Product, Sale, SaleItem, Shop, StockMovement, User
from .security import hash_password

# (nom, sku, catégorie, prix de vente, prix d'achat, stock, seuil d'alerte)
CATALOGUE = [
    ("Riz parfumé 25 kg", "RIZ-25", "Épicerie", 17500, 15000, 40, 8),
    ("Huile de palme 5 L", "HUI-05", "Épicerie", 6500, 5400, 35, 8),
    ("Huile végétale 1 L", "HUI-01", "Épicerie", 1500, 1200, 60, 12),
    ("Sucre en poudre 1 kg", "SUC-01", "Épicerie", 900, 700, 80, 15),
    ("Tomate concentrée 400 g", "TOM-04", "Épicerie", 750, 550, 70, 15),
    ("Spaghetti 500 g", "SPA-05", "Épicerie", 450, 330, 120, 20),
    ("Lait en poudre 400 g", "LAI-04", "Épicerie", 2800, 2300, 30, 8),
    ("Sardines en boîte", "SAR-01", "Épicerie", 600, 450, 90, 20),
    ("Eau minérale 1,5 L", "EAU-15", "Boissons", 500, 350, 150, 30),
    ("Jus de fruits 1 L", "JUS-01", "Boissons", 1000, 750, 45, 10),
    ("Soda 50 cl", "SOD-05", "Boissons", 400, 280, 200, 40),
    ("Bière locale 65 cl", "BIE-65", "Boissons", 800, 600, 100, 24),
    ("Boisson énergisante", "ENE-01", "Boissons", 700, 500, 6, 10),
    ("Savon de ménage", "SAV-01", "Hygiène", 300, 200, 100, 20),
    ("Dentifrice 75 ml", "DEN-75", "Hygiène", 900, 650, 50, 10),
    ("Lessive en poudre 1 kg", "LES-01", "Hygiène", 1800, 1400, 35, 8),
    ("Papier toilette (4 rouleaux)", "PAP-04", "Hygiène", 1200, 900, 3, 10),
    ("Eau de Javel 1 L", "JAV-01", "Hygiène", 700, 500, 40, 10),
    ("Cahier 96 pages", "CAH-96", "Papeterie", 350, 250, 150, 30),
    ("Stylo bille (boîte de 10)", "STY-10", "Papeterie", 1000, 700, 40, 8),
    ("Crédit téléphonique 1 000", "CRE-1K", "Services", 1000, 950, 0, 20),
    ("Ampoule LED 9 W", "AMP-09", "Quincaillerie", 1500, 1100, 25, 6),
    ("Piles AA (paire)", "PIL-AA", "Quincaillerie", 500, 350, 4, 10),
    ("Bougie (paquet)", "BOU-01", "Quincaillerie", 600, 420, 45, 10),
]


def run() -> None:
    random.seed(42)
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    with SessionLocal() as db:
        shop = Shop(name="Boutique La Référence")
        db.add(shop)
        db.flush()
        admin = User(
            shop_id=shop.id,
            email="admin@stockflow.bj",
            full_name="Esther Winsou",
            hashed_password=hash_password("admin123"),
            role="admin",
        )
        seller = User(
            shop_id=shop.id,
            email="vendeur@stockflow.bj",
            full_name="Koffi Mensah",
            hashed_password=hash_password("vendeur123"),
            role="seller",
        )
        db.add_all([admin, seller])

        categories = {n: Category(shop_id=shop.id, name=n) for n in sorted({row[2] for row in CATALOGUE})}
        db.add_all(categories.values())
        db.flush()

        products = []
        for name, sku, cat, price, cost, qty, threshold in CATALOGUE:
            product = Product(
                shop_id=shop.id,
                name=name,
                sku=sku,
                category_id=categories[cat].id,
                price=price,
                cost=cost,
                quantity=qty,
                low_stock_threshold=threshold,
            )
            db.add(product)
            products.append(product)
        db.flush()

        # Historique de ventes sur 30 jours (le stock courant est la valeur de départ).
        now = datetime.now(timezone.utc)
        sellable = [p for p in products if p.quantity > 0]
        weights = [1 / (i + 2) for i in range(len(sellable))]  # quelques best-sellers
        for days_ago in range(29, -1, -1):
            day = (now - timedelta(days=days_ago)).replace(hour=8, minute=0, second=0, microsecond=0)
            for _ in range(random.randint(3, 9) + (3 if day.weekday() >= 4 else 0)):
                sale = Sale(
                    shop_id=shop.id,
                    seller_id=random.choice([admin, seller]).id,
                    total=0,
                    payment_method=random.choices(
                        ["cash", "mobile_money", "card"], [0.55, 0.4, 0.05]
                    )[0],
                    created_at=min(
                        day + timedelta(minutes=random.randint(0, 600)),
                        now - timedelta(minutes=random.randint(1, 90)),  # jamais dans le futur
                    ),
                )
                for product in random.choices(sellable, weights, k=random.randint(1, 4)):
                    qty = random.randint(1, 3)
                    sale.items.append(
                        SaleItem(
                            product_id=product.id,
                            quantity=qty,
                            unit_price=product.price,
                            unit_cost=product.cost,
                        )
                    )
                    sale.total += product.price * qty
                    db.add(StockMovement(product_id=product.id, delta=-qty, reason="sale",
                                         user_id=sale.seller_id, created_at=sale.created_at))
                db.add(sale)

        db.commit()
        print(f"OK : {len(products)} produits, {db.query(Sale).count()} ventes.")
        print("  admin   : admin@stockflow.bj   / admin123")
        print("  vendeur : vendeur@stockflow.bj / vendeur123")


if __name__ == "__main__":
    run()
