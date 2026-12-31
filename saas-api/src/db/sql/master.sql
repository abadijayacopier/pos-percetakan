-- Master schema (public) for POS Percetakan SaaS on Neon PostgreSQL
-- Stores tenant registry (each shop maps to its own PostgreSQL schema)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_code VARCHAR(40) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    owner_name VARCHAR(120) NOT NULL,
    owner_email VARCHAR(150) NOT NULL,
    phone VARCHAR(40),
    address TEXT,
    schema_name VARCHAR(63) UNIQUE NOT NULL,
    subscription_plan VARCHAR(30) NOT NULL DEFAULT 'trial',
    subscription_status VARCHAR(20) NOT NULL DEFAULT 'active',
    expiry_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shops_code ON public.shops (LOWER(shop_code));
CREATE INDEX IF NOT EXISTS idx_shops_status ON public.shops (subscription_status);

CREATE TABLE IF NOT EXISTS public.super_admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(150) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
    plan VARCHAR(30) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    reference VARCHAR(100),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
