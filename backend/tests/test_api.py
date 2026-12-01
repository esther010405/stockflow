def test_login_rejects_bad_password(client):
    r = client.post("/auth/login", data={"username": "admin@test.bj", "password": "nope"})
    assert r.status_code == 401


def test_endpoints_require_auth(client):
    assert client.get("/products").status_code == 401


def test_seller_cannot_create_product(client, seller):
    body = {"name": "Huile 1 L", "sku": "HUI-1", "price": 1500}
    assert client.post("/products", json=body, headers=seller).status_code == 403


def test_admin_creates_product_and_sku_must_be_unique(client, admin):
    body = {"name": "Huile 1 L", "sku": "HUI-1", "price": 1500, "cost": 1200, "quantity": 5}
    r = client.post("/products", json=body, headers=admin)
    assert r.status_code == 201 and r.json()["quantity"] == 5
    assert client.post("/products", json=body, headers=admin).status_code == 409


def test_search_and_low_stock_filter(client, admin):
    assert [p["sku"] for p in client.get("/products?search=riz", headers=admin).json()] == ["RIZ-5"]
    assert [p["sku"] for p in client.get("/products?low_stock=true", headers=admin).json()] == ["SUC-1"]


def test_sale_decrements_stock_and_computes_total(client, seller):
    r = client.post(
        "/sales",
        json={"items": [{"product_id": 1, "quantity": 2}, {"product_id": 2, "quantity": 1}]},
        headers=seller,
    )
    assert r.status_code == 201
    assert r.json()["total"] == 2 * 3500 + 900
    stock = {p["id"]: p["quantity"] for p in client.get("/products", headers=seller).json()}
    assert stock == {1: 8, 2: 1}


def test_sale_rejected_when_stock_insufficient_and_nothing_changes(client, seller):
    r = client.post(
        "/sales",
        json={"items": [{"product_id": 1, "quantity": 1}, {"product_id": 2, "quantity": 5}]},
        headers=seller,
    )
    assert r.status_code == 409
    stock = {p["id"]: p["quantity"] for p in client.get("/products", headers=seller).json()}
    assert stock == {1: 10, 2: 2}  # aucune vente partielle
    assert client.get("/sales", headers=seller).json() == []


def test_duplicate_lines_are_merged_before_stock_check(client, seller):
    r = client.post(
        "/sales",
        json={"items": [{"product_id": 2, "quantity": 2}, {"product_id": 2, "quantity": 1}]},
        headers=seller,
    )
    assert r.status_code == 409  # 3 demandés, 2 en stock


def test_restock_increases_quantity(client, admin):
    r = client.post("/products/2/restock", json={"quantity": 10}, headers=admin)
    assert r.json()["quantity"] == 12


def test_deleted_product_is_hidden_but_sales_history_kept(client, admin, seller):
    client.post("/sales", json={"items": [{"product_id": 1, "quantity": 1}]}, headers=seller)
    assert client.delete("/products/1", headers=admin).status_code == 204
    assert client.get("/products/1", headers=admin).status_code == 404
    assert len(client.get("/sales", headers=admin).json()) == 1


def test_dashboard_is_admin_only_and_counts_sales(client, admin, seller):
    client.post("/sales", json={"items": [{"product_id": 1, "quantity": 2}]}, headers=seller)
    assert client.get("/dashboard", headers=seller).status_code == 403
    d = client.get("/dashboard", headers=admin).json()
    assert d["revenue_today"] == 7000 and d["sales_today"] == 1
    assert d["profit_30d"] == 2 * (3500 - 3000)
    assert d["low_stock_count"] == 1 and len(d["daily"]) == 30


def _register(client, email="nouveau@exemple.bj", password="motdepasse1"):
    body = {"shop_name": "Autre boutique", "full_name": "Awa", "email": email, "password": password}
    return client.post("/auth/register", json=body)


def test_register_creates_admin_with_empty_shop_and_default_categories(client):
    r = _register(client)
    assert r.status_code == 201, r.text
    assert r.json()["user"]["role"] == "admin"
    assert r.json()["user"]["shop_name"] == "Autre boutique"
    auth = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/products", headers=auth).json() == []
    assert len(client.get("/categories", headers=auth).json()) == 5


def test_register_rejects_duplicate_email_and_short_password(client):
    assert _register(client, email="ADMIN@test.bj").status_code == 409
    assert _register(client, password="court").status_code == 422


def test_shops_are_isolated(client, admin, seller):
    client.post("/sales", json={"items": [{"product_id": 1, "quantity": 1}]}, headers=seller)
    other = {"Authorization": f"Bearer {_register(client).json()['access_token']}"}

    assert client.get("/sales", headers=other).json() == []
    assert client.get("/products/1", headers=other).status_code == 404
    assert client.put("/products/1", json={"price": 1}, headers=other).status_code == 404
    assert client.delete("/products/1", headers=other).status_code == 404
    assert client.post("/products/1/restock", json={"quantity": 1}, headers=other).status_code == 404
    sale = {"items": [{"product_id": 1, "quantity": 1}]}
    assert client.post("/sales", json=sale, headers=other).status_code == 404
    foreign_category = {"name": "Test", "sku": "T-1", "price": 1, "category_id": 1}
    assert client.post("/products", json=foreign_category, headers=other).status_code == 404

    d = client.get("/dashboard", headers=other).json()
    assert d["revenue_30d"] == 0 and d["stock_value"] == 0 and d["top_products"] == []
    team = client.get("/auth/team", headers=other).json()
    assert [u["email"] for u in team] == ["nouveau@exemple.bj"]
    assert client.get("/products/1", headers=admin).json()["quantity"] == 9  # intact


def test_only_admin_adds_sellers(client, admin, seller):
    body = {"full_name": "Jean", "email": "jean@exemple.bj", "password": "motdepasse1"}
    assert client.post("/auth/team", json=body, headers=seller).status_code == 403
    r = client.post("/auth/team", json=body, headers=admin)
    assert r.status_code == 201 and r.json()["role"] == "seller"
    assert r.json()["shop_name"] == "Boutique test"


def test_deactivated_seller_loses_access_but_sales_remain(client, admin, seller):
    sale = {"items": [{"product_id": 1, "quantity": 1}]}
    client.post("/sales", json=sale, headers=seller)
    login = {"username": "vendeur@test.bj", "password": "secret123"}

    r = client.patch("/auth/team/2", json={"is_active": False}, headers=admin)
    assert r.status_code == 200 and r.json()["is_active"] is False
    assert client.get("/products", headers=seller).status_code == 401  # session déjà ouverte
    assert client.post("/sales", json=sale, headers=seller).status_code == 401
    assert client.post("/auth/login", data=login).status_code == 403
    assert len(client.get("/sales", headers=admin).json()) == 1

    client.patch("/auth/team/2", json={"is_active": True}, headers=admin)
    assert client.post("/auth/login", data=login).status_code == 200


def test_deactivation_permissions(client, admin, seller):
    off = {"is_active": False}
    assert client.patch("/auth/team/2", json=off, headers=seller).status_code == 403
    assert client.patch("/auth/team/1", json=off, headers=admin).status_code == 400  # compte gérant
    assert client.patch("/auth/team/999", json=off, headers=admin).status_code == 404
    other = {"Authorization": f"Bearer {_register(client).json()['access_token']}"}
    assert client.patch("/auth/team/2", json=off, headers=other).status_code == 404
    assert client.get("/products", headers=seller).status_code == 200
