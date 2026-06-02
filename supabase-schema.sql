-- ═══════════════════════════════════════════════
-- RACE CALENDAR 2026 — Supabase Schema
-- Execute este SQL no Supabase SQL Editor
-- ═══════════════════════════════════════════════

-- ─── USERS ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username   TEXT UNIQUE NOT NULL,
  -- senha guardada como hash bcrypt (gerado via /api/auth/hash)
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  color         TEXT NOT NULL DEFAULT '#ffffff',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CATEGORIES ──────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT UNIQUE NOT NULL,
  slug       TEXT UNIQUE NOT NULL,
  icon       TEXT NOT NULL DEFAULT '📌',
  color      TEXT NOT NULL DEFAULT '#64748b',
  active     BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(id)
);

-- ─── EVENTS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  date         DATE NOT NULL,
  time         TIME,
  who          TEXT NOT NULL CHECK (who IN ('julia','douglas','both')),
  category_id  UUID REFERENCES categories(id) ON DELETE SET NULL,
  distance     TEXT,
  location     TEXT,
  goal         TEXT,
  notes        TEXT,
  highlight    BOOLEAN DEFAULT FALSE,
  active       BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  created_by   UUID REFERENCES users(id),
  updated_by   UUID REFERENCES users(id)
);

-- ─── VACATIONS ───────────────────────────────────
CREATE TABLE IF NOT EXISTS vacations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  who         TEXT NOT NULL CHECK (who IN ('julia','douglas','both')),
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  destination TEXT,
  notes       TEXT,
  color       TEXT DEFAULT '#c084fc',
  active      BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  created_by  UUID REFERENCES users(id),
  updated_by  UUID REFERENCES users(id)
);

-- ─── EVENT LOGS ──────────────────────────────────
CREATE TABLE IF NOT EXISTS event_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id  UUID NOT NULL,
  action     TEXT NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
  old_data   JSONB,
  new_data   JSONB,
  changed_by UUID REFERENCES users(id),
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── TRIGGER: updated_at automático ──────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER vacations_updated_at
  BEFORE UPDATE ON vacations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── SEED: USERS ─────────────────────────────────
-- ATENÇÃO: substitua os hashes abaixo pelos gerados via /api/auth/hash
-- Douglas: senha 20031991
-- Julia: senha 02071997
-- Os hashes reais são gerados na primeira execução do setup
INSERT INTO users (id, username, display_name, color, password_hash) VALUES
  ('00000000-0000-0000-0000-000000000001', 'douglas', 'Douglas Lima',   '#38bdf8', '$HASH_DOUGLAS$'),
  ('00000000-0000-0000-0000-000000000002', 'julia',   'Júlia Bessa',    '#f97068', '$HASH_JULIA$')
ON CONFLICT (username) DO NOTHING;

-- ─── SEED: CATEGORIES ────────────────────────────
INSERT INTO categories (name, slug, icon, color) VALUES
  ('Prova',        'prova',        '🏆', '#f97068'),
  ('Lazer',        'lazer',        '🎉', '#c084fc'),
  ('Aniversário',  'aniversario',  '🎂', '#f5c542'),
  ('Trabalho',     'trabalho',     '💼', '#4ade80')
ON CONFLICT (slug) DO NOTHING;

-- ─── SEED: EVENTS ────────────────────────────────
-- (inseridos após os usuários e categorias existirem)
DO $$
DECLARE
  cat_prova UUID;
  cat_lazer UUID;
  usr_douglas UUID := '00000000-0000-0000-0000-000000000001';
  usr_julia   UUID := '00000000-0000-0000-0000-000000000002';
BEGIN
  SELECT id INTO cat_prova FROM categories WHERE slug = 'prova';
  SELECT id INTO cat_lazer FROM categories WHERE slug = 'lazer';

  INSERT INTO events (name, date, who, category_id, distance, location, goal, highlight, created_by, updated_by) VALUES
    ('Maratona do Rio 5km',  '2026-06-05', 'both',    cat_prova, '5km',    'Rio de Janeiro', '',              FALSE, usr_douglas, usr_douglas),
    ('Maratona do Rio 21km', '2026-06-06', 'douglas', cat_prova, '21km',   'Rio de Janeiro', '',              FALSE, usr_douglas, usr_douglas),
    ('Maratona do Rio 42km', '2026-06-07', 'julia',   cat_prova, '42km',   'Rio de Janeiro', '',              FALSE, usr_julia,   usr_julia),
    ('Maratona do Rio 10km', '2026-06-10', 'douglas', cat_prova, '10km',   'Rio de Janeiro', '',              FALSE, usr_douglas, usr_douglas),
    ('Corrida da Venâncio',  '2026-06-14', 'douglas', cat_prova, NULL,     '',               '',              FALSE, usr_douglas, usr_douglas),
    ('All Running 5km',      '2026-06-14', 'julia',   cat_prova, '5km',    '',               '',              FALSE, usr_julia,   usr_julia),
    ('Corrida da Life',      '2026-06-28', 'julia',   cat_prova, NULL,     '',               '',              FALSE, usr_julia,   usr_julia),
    ('Musal 5km',            '2026-07-12', 'julia',   cat_prova, '5km',    '',               '',              FALSE, usr_julia,   usr_julia),
    ('CPR Etapa Forró 5km',  '2026-08-02', 'julia',   cat_prova, '5km',    '',               '',              FALSE, usr_julia,   usr_julia),
    ('Ironman 70.3 Rio',     '2026-08-09', 'douglas', cat_prova, '70.3mi', 'Rio de Janeiro', 'Finalizar forte', TRUE, usr_douglas, usr_douglas),
    ('Rock in Rio',          '2026-09-12', 'both',    cat_lazer, NULL,     'Rio de Janeiro', '',              FALSE, usr_douglas, usr_douglas)
  ON CONFLICT DO NOTHING;
END $$;
