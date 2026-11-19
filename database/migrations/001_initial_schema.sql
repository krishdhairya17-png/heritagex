-- HeritageX Multi-Shop Integration — Database Schema
-- Run this SQL in Supabase SQL Editor to create all tables.

-- ============================================================
-- SHOPS — Populated from the existing ALL_SHOPS + HTML shops
-- ============================================================
CREATE TABLE IF NOT EXISTS shops (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug          TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  description   TEXT DEFAULT '',
  logo_emoji    TEXT DEFAULT '🔧',
  contact_email TEXT DEFAULT '',
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- Seed the shops from existing rbac.js ALL_SHOPS + HTML pages
INSERT INTO shops (slug, name, description, logo_emoji) VALUES
  ('machine-shop',         'Machine Shop',                             'Lathe work, boring, machining components',       '⚙'),
  ('carriage-wagon',       'Carriage & Wagon Section',                 'Coach maintenance, shed examination, overhauls',  '🚃'),
  ('electrical',           'Electrical / Electronics & Communications', 'Wiring, lighting, communication systems',        '⚡'),
  ('wheel-shop',           'Wheel Shop',                               'Wheel and axle profiling, bearing overhaul',     '☸'),
  ('boiler-welding',       'Boiler & Welding',                         'Boiler repairs, welding, plate work',            '🔥'),
  ('blacksmith',           'Blacksmith Shop',                          'Forging, heat treatment',                        '🔨'),
  ('tin-copper',           'Tin & Copper Shop',                        'Plumbing, tinsmithing, copper work',             '🪣'),
  ('erecting',             'Erecting',                                 'Locomotive assembly and dismantling',             '🏗'),
  ('admin-stores',         'General Administration & Stores',          'Stores, procurement, administration',            '📦'),
  ('carpenter',            'Carpenter Shop',                           'Woodwork, coach body, seats, flooring',          '🪚'),
  ('welding',              'Welding Shop',                             'Arc welding, gas cutting, structural repairs',   '⚡')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- CONVERSATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS conversations (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title         TEXT DEFAULT '',
  created_by    UUID REFERENCES shops(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- CONVERSATION PARTICIPANTS
-- ============================================================
CREATE TABLE IF NOT EXISTS conversation_participants (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  shop_id         UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  joined_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE(conversation_id, shop_id)
);

CREATE INDEX IF NOT EXISTS idx_cp_conv ON conversation_participants(conversation_id);
CREATE INDEX IF NOT EXISTS idx_cp_shop ON conversation_participants(shop_id);

-- Find an existing direct conversation between exactly two shops.
-- Used by messageService before creating a new direct thread.
CREATE OR REPLACE FUNCTION find_direct_conversation(shop_a UUID, shop_b UUID)
RETURNS SETOF conversations
LANGUAGE sql
STABLE
AS $$
  SELECT c.*
  FROM conversations c
  JOIN conversation_participants cp ON cp.conversation_id = c.id
  GROUP BY c.id
  HAVING COUNT(*) = 2
     AND COUNT(*) FILTER (WHERE cp.shop_id IN (shop_a, shop_b)) = 2;
$$;

-- ============================================================
-- MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_shop_id  UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  content         TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, created_at);

-- ============================================================
-- MESSAGE MENTIONS (structured @mention records)
-- ============================================================
CREATE TABLE IF NOT EXISTS message_mentions (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id      UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  mentioned_shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(message_id, mentioned_shop_id)
);

CREATE INDEX IF NOT EXISTS idx_mm_msg ON message_mentions(message_id);
CREATE INDEX IF NOT EXISTS idx_mm_shop ON message_mentions(mentioned_shop_id);

-- ============================================================
-- READ RECEIPTS
-- ============================================================
CREATE TABLE IF NOT EXISTS read_receipts (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  shop_id         UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  last_read_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(conversation_id, shop_id)
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('new_message', 'mention', 'conversation_activity')),
  message_id      UUID REFERENCES messages(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  title           TEXT NOT NULL DEFAULT '',
  body            TEXT DEFAULT '',
  is_read         BOOLEAN DEFAULT false,
  created_at      TIMESTAMPTZ DEFAULT now(),
  metadata        JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_notif_shop ON notifications(recipient_shop_id, is_read, created_at DESC);

-- ============================================================
-- COACHES (from CSV import)
-- ============================================================
CREATE TABLE IF NOT EXISTS coaches (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sl_no           INTEGER,
  type            TEXT NOT NULL DEFAULT '',
  coach_no        TEXT NOT NULL,
  built_year      INTEGER,
  built_at        TEXT DEFAULT '',
  brake_type      TEXT DEFAULT '',
  bearing_type    TEXT DEFAULT '',
  seating_capacity INTEGER,
  is_heritage     BOOLEAN DEFAULT false,
  status          TEXT DEFAULT 'ACTIVE',
  notes           TEXT DEFAULT '',
  imported_at     TIMESTAMPTZ DEFAULT now(),
  UNIQUE(coach_no)
);

CREATE INDEX IF NOT EXISTS idx_coach_type ON coaches(type);
CREATE INDEX IF NOT EXISTS idx_coach_status ON coaches(status);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Enable on all tables for Supabase
-- ============================================================
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE read_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE coaches ENABLE ROW LEVEL SECURITY;

-- For the demo, allow all operations via anon key (tighten for production)
CREATE POLICY "Allow all for anon" ON shops FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON conversations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON conversation_participants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON message_mentions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON read_receipts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON notifications FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON coaches FOR ALL USING (true) WITH CHECK (true);

-- Enable realtime for messages and notifications
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
