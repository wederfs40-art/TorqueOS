-- ============================================================================
-- TorqueOS — Supabase PostgreSQL Multi-Tenant Schema
-- Isolamento rigoroso por tenant_id (Row Level Security) + RBAC
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Planos SaaS Globais
CREATE TABLE IF NOT EXISTS saas_plans (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL CHECK (tier IN ('patio', 'pro', 'master')),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  monthly_price_brl NUMERIC(10, 2) NOT NULL,
  yearly_price_brl NUMERIC(10, 2) NOT NULL,
  max_users INTEGER NOT NULL DEFAULT 5,
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Oficinas (Tenants)
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  cnpj TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#F59E0B',
  plan_id TEXT NOT NULL REFERENCES saas_plans(id),
  subscription_status TEXT NOT NULL DEFAULT 'trialing'
    CHECK (subscription_status IN ('trialing', 'active', 'past_due', 'canceled')),
  trial_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Usuários da Oficina (RBAC)
CREATE TABLE IF NOT EXISTS tenant_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  auth_user_id UUID, -- Vinculado a auth.users do Supabase
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'owner', 'advisor', 'mechanic', 'financial')),
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenant_users_tenant ON tenant_users(tenant_id);

-- 4. Clientes
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cpf_cnpj TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customers_tenant ON customers(tenant_id);

-- 5. Veículos
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  plate TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL,
  engine_code TEXT NOT NULL,
  fuel_type TEXT NOT NULL CHECK (fuel_type IN ('flex', 'gasoline', 'diesel', 'electric', 'hybrid')),
  body_type TEXT NOT NULL CHECK (body_type IN ('hatch', 'sedan', 'pickup', 'suv', 'moto')),
  vin TEXT,
  current_km INTEGER NOT NULL DEFAULT 0,
  avg_monthly_km INTEGER NOT NULL DEFAULT 1000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_tenant_plate ON vehicles(tenant_id, plate);

-- 6. Ordens de Serviço (O.S.)
CREATE TABLE IF NOT EXISTS work_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  os_number INTEGER NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id),
  status TEXT NOT NULL DEFAULT 'checkin'
    CHECK (status IN ('checkin', 'awaiting_approval', 'awaiting_parts', 'in_progress', 'quality_check', 'ready_delivered')),
  public_approval_token TEXT NOT NULL UNIQUE,
  complaint TEXT NOT NULL,
  parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  services JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_parts NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_services NUMERIC(12, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  customer_approved_at TIMESTAMPTZ,
  customer_approval_signature TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_work_orders_tenant_status ON work_orders(tenant_id, status);
CREATE INDEX idx_work_orders_token ON work_orders(public_approval_token);

-- 7. Checklist Visual de Entrada
CREATE TABLE IF NOT EXISTS vehicle_checklists (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  fuel_level INTEGER NOT NULL DEFAULT 50,
  km_at_entry INTEGER NOT NULL DEFAULT 0,
  damage_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  media_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  customer_signature_data_url TEXT,
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Telemetria & Diagnóstico OBD2 / UDS
CREATE TABLE IF NOT EXISTS obd2_telemetry (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id),
  adapter_type TEXT NOT NULL,
  protocol TEXT NOT NULL,
  dtcs JSONB NOT NULL DEFAULT '[]'::jsonb,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_diagnosis_summary TEXT,
  uds_actions_executed JSONB DEFAULT '[]'::jsonb,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_obd2_telemetry_os ON obd2_telemetry(work_order_id);

-- 9. Enciclopédia Técnica Automotiva (Base Global gerenciada pelo Super Admin)
CREATE TABLE IF NOT EXISTS technical_specs (
  id TEXT PRIMARY KEY,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  years TEXT NOT NULL,
  engine_code TEXT NOT NULL,
  displacement TEXT NOT NULL,
  firing_order TEXT NOT NULL,
  torques JSONB NOT NULL DEFAULT '[]'::jsonb,
  timing_system JSONB NOT NULL DEFAULT '{}'::jsonb,
  fluids JSONB NOT NULL DEFAULT '[]'::jsonb,
  electrical_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Catálogo Global de Peças & Equivalências
CREATE TABLE IF NOT EXISTS catalog_parts (
  id TEXT PRIMARY KEY,
  engine_code TEXT NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  oem_code TEXT NOT NULL,
  equivalents JSONB NOT NULL DEFAULT '[]'::jsonb,
  reference_price_brl NUMERIC(10, 2) NOT NULL DEFAULT 0
);

-- 11. Estoque Local da Oficina (com rastreio de NF-e)
CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  oem_code TEXT NOT NULL,
  ean TEXT,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
  min_quantity NUMERIC(10, 2) NOT NULL DEFAULT 2,
  average_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  sale_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  last_nfe_key TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inventory_tenant_oem ON inventory_items(tenant_id, oem_code);

-- 12. Financeiro & Comissões
CREATE TABLE IF NOT EXISTS financial_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  work_order_id UUID REFERENCES work_orders(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'commission')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. CRM Preventivo Pós-Venda
CREATE TABLE IF NOT EXISTS crm_reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  predicted_service_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'contacted', 'scheduled', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Isolamento Multi-Tenant
-- ============================================================================
ALTER TABLE tenant_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE obd2_telemetry ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_reminders ENABLE ROW LEVEL SECURITY;

-- Exemplo de política padrão baseada em JWT claim `tenant_id`
CREATE POLICY "tenant_isolation_customers" ON customers
  USING (tenant_id::text = current_setting('request.jwt.claims', true)::json->>'tenant_id');

CREATE POLICY "tenant_isolation_vehicles" ON vehicles
  USING (tenant_id::text = current_setting('request.jwt.claims', true)::json->>'tenant_id');

CREATE POLICY "tenant_isolation_work_orders" ON work_orders
  USING (tenant_id::text = current_setting('request.jwt.claims', true)::json->>'tenant_id');

CREATE POLICY "tenant_isolation_inventory" ON inventory_items
  USING (tenant_id::text = current_setting('request.jwt.claims', true)::json->>'tenant_id');

CREATE POLICY "tenant_isolation_financial" ON financial_transactions
  USING (tenant_id::text = current_setting('request.jwt.claims', true)::json->>'tenant_id');
