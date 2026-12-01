export type User = { id: number; email: string; full_name: string; role: "admin" | "seller"; shop_name: string; is_active: boolean };

export type Category = { id: number; name: string };

export type Product = {
  id: number;
  name: string;
  sku: string;
  category_id: number | null;
  category: Category | null;
  price: number;
  cost: number;
  quantity: number;
  low_stock_threshold: number;
};

export type PaymentMethod = "cash" | "mobile_money" | "card";

export type Sale = {
  id: number;
  total: number;
  payment_method: PaymentMethod;
  created_at: string;
  seller: User;
  items: { product_id: number; quantity: number; unit_price: number; product: Product }[];
};

export type Dashboard = {
  revenue_today: number;
  sales_today: number;
  revenue_30d: number;
  profit_30d: number;
  stock_value: number;
  low_stock_count: number;
  out_of_stock_count: number;
  daily: { date: string; revenue: number; sales: number }[];
  top_products: { product_id: number; name: string; quantity: number; revenue: number }[];
};
