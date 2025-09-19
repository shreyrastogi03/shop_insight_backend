-- Create tables for shop_insight database

-- Drop existing tables if they exist
DROP TABLE IF EXISTS public.order_items;
DROP TABLE IF EXISTS public.orders;
DROP TABLE IF EXISTS public.products;
DROP TABLE IF EXISTS public.customers;

-- Create tables
CREATE TABLE public.customers (
    id BIGSERIAL PRIMARY KEY,
    customer_id VARCHAR(255) NOT NULL,
    shop_domain VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    phone VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(customer_id, shop_domain)
);

CREATE TABLE public.orders (
    id BIGSERIAL PRIMARY KEY,
    order_id VARCHAR(255) NOT NULL,
    shop_domain VARCHAR(255) NOT NULL,
    order_number VARCHAR(255),
    customer_id VARCHAR(255),
    total_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    financial_status VARCHAR(50),
    fulfillment_status VARCHAR(50),
    raw JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(order_id, shop_domain),
    FOREIGN KEY (customer_id, shop_domain) REFERENCES customers(customer_id, shop_domain)
);

CREATE TABLE public.products (
    id BIGSERIAL PRIMARY KEY,
    product_id VARCHAR(255) NOT NULL,
    shop_domain VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    handle VARCHAR(255),
    description TEXT,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    vendor VARCHAR(255),
    product_type VARCHAR(255),
    available_for_sale BOOLEAN DEFAULT true,
    status VARCHAR(50) DEFAULT 'active',
    tags TEXT[],
    variant_count INTEGER DEFAULT 0,
    raw JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(product_id, shop_domain)
);

CREATE TABLE public.order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id VARCHAR(255) NOT NULL,
    shop_domain VARCHAR(255) NOT NULL,
    product_id VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (order_id, shop_domain) REFERENCES orders(order_id, shop_domain),
    FOREIGN KEY (product_id, shop_domain) REFERENCES products(product_id, shop_domain)
);

-- Create indexes
CREATE INDEX idx_customers_shop ON customers(shop_domain);
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_orders_shop ON orders(shop_domain);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_products_shop ON products(shop_domain);
CREATE INDEX idx_order_items_order ON order_items(order_id, shop_domain);

-- Enable Row Level Security on all tables
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- Create policies

-- Customers policies
CREATE POLICY "customers_read_policy" ON customers
    FOR SELECT
    USING (true);

CREATE POLICY "customers_insert_policy" ON customers
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "customers_update_policy" ON customers
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Orders policies
CREATE POLICY "orders_read_policy" ON orders
    FOR SELECT
    USING (true);

CREATE POLICY "orders_insert_policy" ON orders
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "orders_update_policy" ON orders
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Products policies
CREATE POLICY "products_read_policy" ON products
    FOR SELECT
    USING (true);

CREATE POLICY "products_insert_policy" ON products
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "products_update_policy" ON products
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Order items policies
CREATE POLICY "order_items_read_policy" ON order_items
    FOR SELECT
    USING (true);

CREATE POLICY "order_items_insert_policy" ON order_items
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "order_items_update_policy" ON order_items
    FOR UPDATE
    USING (true)
    WITH CHECK (true);





    