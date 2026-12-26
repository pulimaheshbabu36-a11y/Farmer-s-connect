import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const currentDir = import.meta?.url ? path.dirname(fileURLToPath(import.meta.url)) : path.join(process.cwd(), 'server');
const rootDir = path.resolve(currentDir, '..');

function isServerlessRuntime() {
  return Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

function getPgUrl() {
  return process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL || process.env.DATABASE_URL || '';
}

export function isPostgresMode() {
  return Boolean(getPgUrl());
}

function toPgSql(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

let pgPool = null;
let sqliteDb = null;
let initPromise = null;

async function getBackend() {
  const pgUrl = getPgUrl();
  if (pgUrl) {
    if (!pgPool) {
      const { Pool, neonConfig } = await import('@neondatabase/serverless');
      if (!globalThis.WebSocket) {
        const { default: ws } = await import('ws');
        neonConfig.webSocketConstructor = ws;
      }
      pgPool = new Pool({ connectionString: pgUrl });
    }
    return { type: 'pg', pool: pgPool };
  }

  if (!sqliteDb) {
    let DatabaseSync;
    try {
      ({ DatabaseSync } = await import('node:sqlite'));
    } catch {
      throw new Error('Neon DATABASE_URL is not configured in Netlify Environment Variables. Please add DATABASE_URL from neon.tech.');
    }
    const dataDir = isServerlessRuntime() ? '/tmp/fc-data' : path.join(rootDir, 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'farmers_connect.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  }
  return { type: 'sqlite', db: sqliteDb };
}

export async function dbGet(sql, params = []) {
  await ensureReady();
  return rawGet(sql, params);
}

export async function dbAll(sql, params = []) {
  await ensureReady();
  return rawAll(sql, params);
}

export async function dbRun(sql, params = []) {
  await ensureReady();
  return rawRun(sql, params);
}

export async function dbInsert(sql, params = []) {
  await ensureReady();
  return rawInsert(sql, params);
}

async function rawGet(sql, params = []) {
  const backend = await getBackend();
  if (backend.type === 'pg') {
    const res = await backend.pool.query(toPgSql(sql), params);
    return res.rows[0] || null;
  }
  return backend.db.prepare(sql).get(...params) || null;
}

async function rawAll(sql, params = []) {
  const backend = await getBackend();
  if (backend.type === 'pg') {
    const res = await backend.pool.query(toPgSql(sql), params);
    return res.rows;
  }
  return backend.db.prepare(sql).all(...params);
}

async function rawRun(sql, params = []) {
  const backend = await getBackend();
  if (backend.type === 'pg') {
    const res = await backend.pool.query(toPgSql(sql), params);
    return { changes: res.rowCount || 0 };
  }
  const info = backend.db.prepare(sql).run(...params);
  return { changes: Number(info.changes || 0) };
}

async function rawInsert(sql, params = []) {
  const finalSql = /\bRETURNING\b/i.test(sql) ? sql : `${sql} RETURNING id`;
  const backend = await getBackend();
  if (backend.type === 'pg') {
    const res = await backend.pool.query(toPgSql(finalSql), params);
    return Number(res.rows[0]?.id);
  }
  const row = backend.db.prepare(finalSql).get(...params);
  return Number(row?.id);
}

async function rawExec(sql) {
  const backend = await getBackend();
  if (backend.type === 'pg') {
    await backend.pool.query(sql);
  } else {
    backend.db.exec(sql);
  }
}

export async function logActivity(actorRole, actorName, action, details) {
  await dbRun(
    `INSERT INTO activity_logs (actor_role, actor_name, action, details, created_at) VALUES (?, ?, ?, ?, ?)`,
    [actorRole, actorName, action, details, new Date().toISOString()]
  );
}

async function initializeSchemaAndSeed() {
  const backend = await getBackend();
  const idCol = backend.type === 'pg' ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';

  await rawExec(`
    CREATE TABLE IF NOT EXISTS users (
      id ${idCol},
      role TEXT NOT NULL CHECK(role IN ('farmer', 'shop_owner', 'merchant')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT,
      firebase_uid TEXT,
      password_hash TEXT NOT NULL,
      location_name TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      phone_verified INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 0,
      admin_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'suspended')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shops (
      id ${idCol},
      owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      shop_name TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      whatsapp_number TEXT,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT,
      pincode TEXT,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      google_maps_url TEXT,
      delivery_available INTEGER NOT NULL DEFAULT 0,
      delivery_notes TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS barcode_catalog (
      barcode TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('fertilizers', 'pesticides', 'insecticides')),
      net_weight TEXT NOT NULL,
      mrp DOUBLE PRECISION NOT NULL,
      description TEXT NOT NULL,
      dosage TEXT,
      image_url TEXT
    );

    CREATE TABLE IF NOT EXISTS products (
      id ${idCol},
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      barcode TEXT,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('fertilizers', 'pesticides', 'insecticides')),
      net_weight TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      description TEXT,
      dosage TEXT,
      image_url TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      video_url TEXT,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id ${idCol},
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      contact_type TEXT NOT NULL DEFAULT 'inquiry',
      requested_quantity INTEGER NOT NULL DEFAULT 1,
      message TEXT,
      needs_delivery INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      owner_reply TEXT,
      responded_at TEXT,
      updated_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id ${idCol},
      recipient_role TEXT NOT NULL CHECK(recipient_role IN ('farmer', 'shop_owner', 'merchant', 'admin', 'all')),
      recipient_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_tab TEXT,
      reference_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_reads (
      notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      read_at TEXT NOT NULL,
      PRIMARY KEY (notification_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id ${idCol},
      actor_role TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shop_photos (
      id ${idCol},
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crop_yields (
      id ${idCol},
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      crop_category TEXT NOT NULL,
      crop_name TEXT NOT NULL,
      variety_type TEXT NOT NULL,
      quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'Quintals',
      price_per_unit DOUBLE PRECISION NOT NULL DEFAULT 0,
      quality_grade TEXT,
      harvest_date TEXT,
      description TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      video_url TEXT,
      location_name TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      contact_number TEXT NOT NULL,
      delivery_available INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'sold_out')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS yield_offers (
      id ${idCol},
      yield_id INTEGER NOT NULL REFERENCES crop_yields(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
      offered_price DOUBLE PRECISION,
      needs_transport INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      farmer_reply TEXT,
      responded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS farm_equipment (
      id ${idCol},
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      sub_type TEXT,
      title TEXT NOT NULL,
      brand_or_breed TEXT,
      condition TEXT NOT NULL CHECK(condition IN ('first_hand', 'second_hand')),
      price DOUBLE PRECISION NOT NULL,
      negotiable INTEGER NOT NULL DEFAULT 1,
      quantity INTEGER NOT NULL DEFAULT 1,
      description TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      video_url TEXT,
      location_name TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      contact_number TEXT NOT NULL,
      delivery_available INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS equipment_inquiries (
      id ${idCol},
      equipment_id INTEGER NOT NULL REFERENCES farm_equipment(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_quantity INTEGER NOT NULL DEFAULT 1,
      offered_price DOUBLE PRECISION,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      seller_reply TEXT,
      responded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS feedback_queries (
      id ${idCol},
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_role TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_phone TEXT,
      user_email TEXT,
      type TEXT NOT NULL CHECK(type IN ('query', 'feedback')),
      rating INTEGER,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'clarified')),
      admin_reply TEXT,
      replied_at TEXT,
      email_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_challenges (
      nonce TEXT PRIMARY KEY,
      expires_at TEXT NOT NULL,
      used_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_rate_limits (
      bucket_key TEXT PRIMARY KEY,
      failures INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_verifications (
      id ${idCol},
      channel TEXT NOT NULL CHECK(channel IN ('phone', 'email')),
      target TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('register', 'login', 'reset')),
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      verified_at TEXT,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing databases
  if (backend.type === 'pg') {
    await rawExec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS firebase_uid TEXT;`);
    await rawExec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified INTEGER NOT NULL DEFAULT 0;`);
    await rawExec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified INTEGER NOT NULL DEFAULT 0;`);
    await rawExec(`ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_verified INTEGER NOT NULL DEFAULT 0;`);
    await rawExec(`ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;`);
    await rawExec(`ALTER TABLE products ADD COLUMN IF NOT EXISTS photos_json TEXT NOT NULL DEFAULT '[]';`);
    await rawExec(`ALTER TABLE products ADD COLUMN IF NOT EXISTS video_url TEXT;`);
    await rawExec(`ALTER TABLE barcode_catalog ADD COLUMN IF NOT EXISTS image_url TEXT;`);
    await rawExec(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS requested_quantity INTEGER NOT NULL DEFAULT 1;`);
    await rawExec(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS owner_reply TEXT;`);
    await rawExec(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS responded_at TEXT;`);
    await rawExec(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS updated_at TEXT;`);
    await rawExec(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'users_role_check'
            AND pg_get_constraintdef(oid) LIKE '%merchant%'
        ) THEN
          ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
          ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('farmer', 'shop_owner', 'merchant'));
        END IF;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await rawExec(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'users_status_check'
            AND pg_get_constraintdef(oid) LIKE '%pending%'
        ) THEN
          ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;
          ALTER TABLE users ADD CONSTRAINT users_status_check CHECK (status IN ('pending', 'active', 'suspended'));
        END IF;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await rawExec(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'notifications_recipient_role_check'
            AND pg_get_constraintdef(oid) LIKE '%merchant%'
        ) THEN
          ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_recipient_role_check;
          ALTER TABLE notifications ADD CONSTRAINT notifications_recipient_role_check CHECK (recipient_role IN ('farmer', 'shop_owner', 'merchant', 'admin', 'all'));
        END IF;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await rawExec(`
      UPDATE users SET admin_verified = 1
      WHERE role = 'shop_owner' AND status = 'active' AND admin_verified = 0
        AND EXISTS (SELECT 1 FROM shops s WHERE s.owner_id = users.id AND s.verified = 1);
    `);
  } else {
    const userColsBefore = await rawAll(`PRAGMA table_info(users)`);
    if (!userColsBefore.some((c) => c.name === 'firebase_uid')) {
      await rawExec(`ALTER TABLE users ADD COLUMN firebase_uid TEXT;`);
    }
    if (!userColsBefore.some((c) => c.name === 'phone_verified')) {
      await rawExec(`ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0;`);
    }
    if (!userColsBefore.some((c) => c.name === 'email_verified')) {
      await rawExec(`ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;`);
    }
    if (!userColsBefore.some((c) => c.name === 'admin_verified')) {
      await rawExec(`ALTER TABLE users ADD COLUMN admin_verified INTEGER NOT NULL DEFAULT 0;`);
    }
    await rawExec(`
      UPDATE users SET admin_verified = 1
      WHERE role = 'shop_owner' AND status = 'active' AND admin_verified = 0
        AND EXISTS (SELECT 1 FROM shops s WHERE s.owner_id = users.id AND s.verified = 1);
    `);
    const usersSchema = await rawGet(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`);
    if (usersSchema?.sql && (!usersSchema.sql.includes("'merchant'") || !usersSchema.sql.includes("'pending'"))) {
      await rawExec(`
        PRAGMA foreign_keys = OFF;
        BEGIN;
        CREATE TABLE users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role TEXT NOT NULL CHECK(role IN ('farmer', 'shop_owner', 'merchant')),
          name TEXT NOT NULL,
          phone TEXT NOT NULL UNIQUE,
          email TEXT,
          firebase_uid TEXT,
          password_hash TEXT NOT NULL,
          location_name TEXT,
          latitude DOUBLE PRECISION,
          longitude DOUBLE PRECISION,
          phone_verified INTEGER NOT NULL DEFAULT 0,
          email_verified INTEGER NOT NULL DEFAULT 0,
          admin_verified INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'suspended')),
          created_at TEXT NOT NULL
        );
        INSERT INTO users_new (id, role, name, phone, email, firebase_uid, password_hash, location_name, latitude, longitude, phone_verified, email_verified, admin_verified, status, created_at)
        SELECT id, role, name, phone, email, firebase_uid, password_hash, location_name, latitude, longitude, COALESCE(phone_verified, 0), COALESCE(email_verified, 0), COALESCE(admin_verified, 0), status, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
        COMMIT;
        PRAGMA foreign_keys = ON;
      `);
    }
    const notifSchema = await rawGet(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notifications'`);
    if (notifSchema?.sql && !notifSchema.sql.includes("'merchant'")) {
      await rawExec(`
        PRAGMA foreign_keys = OFF;
        BEGIN;
        CREATE TABLE notifications_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          recipient_role TEXT NOT NULL CHECK(recipient_role IN ('farmer', 'shop_owner', 'merchant', 'admin', 'all')),
          recipient_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          event_type TEXT NOT NULL,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          link_tab TEXT,
          reference_id INTEGER,
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        INSERT INTO notifications_new (id, recipient_role, recipient_user_id, event_type, title, message, link_tab, reference_id, is_read, created_at)
        SELECT id, recipient_role, recipient_user_id, event_type, title, message, link_tab, reference_id, is_read, created_at FROM notifications;
        DROP TABLE notifications;
        ALTER TABLE notifications_new RENAME TO notifications;
        COMMIT;
        PRAGMA foreign_keys = ON;
      `);
    }
    const prodCols = await rawAll(`PRAGMA table_info(products)`);
    if (!prodCols.some((c) => c.name === 'image_url')) {
      await rawExec(`ALTER TABLE products ADD COLUMN image_url TEXT;`);
    }
    if (!prodCols.some((c) => c.name === 'photos_json')) {
      await rawExec(`ALTER TABLE products ADD COLUMN photos_json TEXT NOT NULL DEFAULT '[]';`);
    }
    if (!prodCols.some((c) => c.name === 'video_url')) {
      await rawExec(`ALTER TABLE products ADD COLUMN video_url TEXT;`);
    }
    const catCols = await rawAll(`PRAGMA table_info(barcode_catalog)`);
    if (!catCols.some((c) => c.name === 'image_url')) {
      await rawExec(`ALTER TABLE barcode_catalog ADD COLUMN image_url TEXT;`);
    }
    const inqCols = await rawAll(`PRAGMA table_info(inquiries)`);
    if (!inqCols.some((c) => c.name === 'requested_quantity')) {
      await rawExec(`ALTER TABLE inquiries ADD COLUMN requested_quantity INTEGER NOT NULL DEFAULT 1;`);
    }
    if (!inqCols.some((c) => c.name === 'owner_reply')) {
      await rawExec(`ALTER TABLE inquiries ADD COLUMN owner_reply TEXT;`);
    }
    if (!inqCols.some((c) => c.name === 'responded_at')) {
      await rawExec(`ALTER TABLE inquiries ADD COLUMN responded_at TEXT;`);
    }
    if (!inqCols.some((c) => c.name === 'updated_at')) {
      await rawExec(`ALTER TABLE inquiries ADD COLUMN updated_at TEXT;`);
    }
  }
  await rawExec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);`);
  await rawExec(`CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_role, recipient_user_id, id DESC);`);

  const catalogSeed = [
    ['8901234567001', 'Neem Coated Urea (46% N)', 'IFFCO', 'fertilizers', '45 kg', 266.5, 'High-efficiency nitrogen fertilizer with neem coating for slow nutrient release and better crop uptake.', '50-100 kg per acre depending on crop stage'],
    ['8901234567002', 'DAP (Di-Ammonium Phosphate 18-46-0)', 'Coromandel Gromor', 'fertilizers', '50 kg', 1350, 'Granular phosphatic fertilizer ideal for basal application to boost root growth and early vigor.', '50 kg per acre at sowing time'],
    ['8901234567003', 'NPK 19:19:19 Water Soluble', 'Mahadhan', 'fertilizers', '1 kg', 145, '100% water-soluble balanced fertilizer for foliar spray and drip fertigation across vegetables and cereals.', '5 g per liter of water'],
    ['8901234567004', 'Muriate of Potash (MOP 60% K2O)', 'IPL', 'fertilizers', '50 kg', 1700, 'Improves grain filling, fruit quality, disease resistance, and water regulation in crops.', '25-40 kg per acre'],
    ['8901234567005', 'Roundup Glyphosate 41% SL', 'Bayer', 'pesticides', '1 L', 490, 'Broad-spectrum systemic herbicide/weedicide for effective control of annual and perennial weeds.', '8-10 ml per liter of water'],
    ['8901234567006', 'Mancozeb 75% WP (Dithane M-45)', 'UPL', 'pesticides', '500 g', 280, 'Contact fungicide protecting paddy, chilli, tomato, and potato from leaf spot and blight diseases.', '2.5 g per liter of water'],
    ['8901234567007', 'Bavistin Carbendazim 50% WP', 'Crystal Crop', 'pesticides', '250 g', 235, 'Systemic fungicide for seed treatment and foliar control of powdery mildew, anthracnose, and root rot.', '1-2 g per liter of water'],
    ['8901234567008', 'Amistar Top Fungicide', 'Syngenta', 'pesticides', '200 ml', 620, 'Dual-action broad-spectrum fungicide for healthier foliage and higher yield quality.', '1 ml per liter of water'],
    ['8901234567009', 'Confidor Imidacloprid 17.8% SL', 'Bayer', 'insecticides', '250 ml', 390, 'Systemic insecticide effective against sucking pests like aphids, jassids, thrips, and whiteflies.', '0.5 ml per liter of water'],
    ['8901234567010', 'Coragen Chlorantraniliprole 18.5% SC', 'FMC', 'insecticides', '150 ml', 1650, 'Long-duration larvicide targeting stem borer, fruit borer, and bollworm in paddy, cotton, and vegetables.', '0.3 ml per liter of water'],
    ['8901234567011', 'Chlorpyrifos 20% EC (Dursban)', 'Dow Agro', 'insecticides', '1 L', 440, 'Broad-spectrum contact and stomach insecticide for termites, soil pests, and leaf folders.', '2 ml per liter of water'],
    ['8901234567012', 'Neemazal Azadirachtin 1% EC', 'EID Parry', 'insecticides', '500 ml', 520, 'Botanical organic insecticide safe for beneficial insects; disrupts pest feeding and reproduction.', '2-3 ml per liter of water'],
  ];

  for (const row of catalogSeed) {
    await rawRun(
      `INSERT INTO barcode_catalog (barcode, name, brand, category, net_weight, mrp, description, dosage)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (barcode) DO NOTHING`,
      row
    );
  }

  await rawRun(
    `INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING`,
    ['maintenance_mode', 'false']
  );
  await rawRun(
    `INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING`,
    ['announcement', "Welcome to Farmer's Connect — Find verified fertilizers, pesticides, and insecticides near your farm."]
  );
  await rawRun(
    `INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING`,
    ['app_updated_at', new Date().toISOString()]
  );

  const countRow = await rawGet(`SELECT COUNT(*) AS cnt FROM users`);
  if (Number(countRow?.cnt || 0) === 0) {
    await seedInitialUsersAndShops();
  }
  await seedMarketplaceIfEmpty();
}

async function seedInitialUsersAndShops() {

  const now = new Date().toISOString();
  const demoPass = hashPassword('farmer123');
  const ownerPass = hashPassword('shop123');

  await rawInsert(
    `INSERT INTO users (role, name, phone, email, password_hash, location_name, latitude, longitude, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?) RETURNING id`,
    ['farmer', 'Ramesh Babu', '9876543210', 'ramesh@farm.in', demoPass, 'Mangalagiri, Guntur', 16.4307, 80.5683, now]
  );

  const shopOwners = [
    {
      name: 'Srinivas Rao',
      phone: '9848011122',
      email: 'srinivas@kisanagro.in',
      shop_name: 'Sri Lakshmi Kisan Agro Kendra',
      address: 'Main Bazaar Road, Near Rythu Depot, Mangalagiri',
      city: 'Mangalagiri',
      district: 'Guntur',
      pincode: '522503',
      lat: 16.4342,
      lng: 80.5668,
      delivery: 1,
      delivery_notes: 'Free delivery within 10 km for orders above ₹2,000',
      photos: ['/images/shop-demo-1.svg'],
      products: [
        { barcode: '8901234567001', price: 266, qty: 42 },
        { barcode: '8901234567002', price: 1350, qty: 18 },
        { barcode: '8901234567005', price: 475, qty: 15 },
        { barcode: '8901234567009', price: 380, qty: 24 },
        { barcode: '8901234567010', price: 1620, qty: 9 },
      ],
    },
    {
      name: 'Venkatesh Reddy',
      phone: '9848022233',
      email: 'venkatesh@greenharvest.in',
      shop_name: 'Green Harvest Agri Inputs',
      address: 'NH-16 Service Road, Pedakakani Cross',
      city: 'Pedakakani',
      district: 'Guntur',
      pincode: '522509',
      lat: 16.3489,
      lng: 80.4912,
      delivery: 1,
      delivery_notes: 'Same-day tractor/van delivery up to 15 km',
      photos: ['/images/shop-demo-2.svg'],
      products: [
        { barcode: '8901234567003', price: 140, qty: 60 },
        { barcode: '8901234567004', price: 1690, qty: 12 },
        { barcode: '8901234567006', price: 270, qty: 30 },
        { barcode: '8901234567007', price: 230, qty: 20 },
        { barcode: '8901234567011', price: 430, qty: 14 },
      ],
    },
    {
      name: 'Prakash Naidu',
      phone: '9848033344',
      email: 'prakash@annadata.in',
      shop_name: 'Annadata Crop Care & Seeds',
      address: 'Market Yard Gate 2, Tenali Road',
      city: 'Tenali',
      district: 'Guntur',
      pincode: '522201',
      lat: 16.2428,
      lng: 80.6400,
      delivery: 0,
      delivery_notes: 'Shop pickup only (6:30 AM – 8:30 PM)',
      photos: ['/images/shop-demo-3.svg'],
      products: [
        { barcode: '8901234567001', price: 266, qty: 25 },
        { barcode: '8901234567008', price: 610, qty: 11 },
        { barcode: '8901234567012', price: 510, qty: 19 },
        { barcode: '8901234567009', price: 385, qty: 0, available: 0 },
      ],
    },
  ];

  for (const s of shopOwners) {
    const ownerId = await rawInsert(
      `INSERT INTO users (role, name, phone, email, password_hash, location_name, latitude, longitude, status, created_at)
       VALUES ('shop_owner', ?, ?, ?, ?, ?, ?, ?, 'active', ?) RETURNING id`,
      [s.name, s.phone, s.email, ownerPass, `${s.city}, ${s.district}`, s.lat, s.lng, now]
    );
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`;
    const shopId = await rawInsert(
      `INSERT INTO shops (owner_id, shop_name, contact_number, whatsapp_number, address, city, district, pincode, latitude, longitude, google_maps_url, delivery_available, delivery_notes, photos_json, status, verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?) RETURNING id`,
      [
        ownerId,
        s.shop_name,
        s.phone,
        s.phone,
        s.address,
        s.city,
        s.district,
        s.pincode,
        s.lat,
        s.lng,
        mapsUrl,
        s.delivery,
        s.delivery_notes,
        JSON.stringify(s.photos),
        now,
        now,
      ]
    );

    for (const p of s.products) {
      const cat = await rawGet(`SELECT * FROM barcode_catalog WHERE barcode = ?`, [p.barcode]);
      if (cat) {
        await rawRun(
          `INSERT INTO products (shop_id, barcode, name, brand, category, net_weight, price, quantity, description, dosage, is_available, is_published, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            shopId,
            cat.barcode,
            cat.name,
            cat.brand,
            cat.category,
            cat.net_weight,
            p.price,
            p.qty,
            cat.description,
            cat.dosage,
            p.available ?? (p.qty > 0 ? 1 : 0),
            now,
            now,
          ]
        );
      }
    }
  }

  await rawRun(
    `INSERT INTO activity_logs (actor_role, actor_name, action, details, created_at) VALUES (?, ?, ?, ?, ?)`,
    ['system', 'System', 'seed_initialized', 'Seeded initial demo shops, farmer account, and 12 agricultural barcode catalog products.', now]
  );
}

async function seedMarketplaceIfEmpty() {
  const now = new Date().toISOString();
  const merchRow = await rawGet(`SELECT id FROM users WHERE role = 'merchant' LIMIT 1`);
  if (!merchRow) {
    await rawInsert(
      `INSERT INTO users (role, name, phone, email, password_hash, location_name, latitude, longitude, status, created_at)
       VALUES ('merchant', ?, ?, ?, ?, ?, ?, ?, 'active', ?) RETURNING id`,
      ['Koteswara Rao (Buyer)', '9848055566', 'buyer@gunturmandi.in', hashPassword('merchant123'), 'Guntur Market Yard', 16.3067, 80.4365, now]
    );
  }

  const farmerRow = await rawGet(`SELECT id, phone, location_name, latitude, longitude FROM users WHERE role = 'farmer' ORDER BY id ASC LIMIT 1`);
  const shopOwnerRow = await rawGet(`SELECT id, phone, location_name, latitude, longitude FROM users WHERE role = 'shop_owner' ORDER BY id ASC LIMIT 1`);

  const yieldCount = await rawGet(`SELECT COUNT(*) AS cnt FROM crop_yields`);
  if (Number(yieldCount?.cnt || 0) === 0 && farmerRow) {
    const sampleYields = [
      ['rice', 'Rice / Paddy', 'Sona Masoori (BPT 5204)', 65, 'Quintals', 2450, 'Grade A • Well Dried (12% moisture)', '2026-12-10', 'Freshly harvested Sona Masoori paddy, clean grain, ready for direct mandi or mill pickup.', '["/images/shop-demo-1.svg"]', 1],
      ['chilli', 'Chilli / Mirchi', 'Guntur Sannam (S4 / 334)', 30, 'Quintals', 18200, 'Export Quality • Bright Red', '2026-12-08', 'Sun-dried Guntur S4 red chillies packed in 40kg bags. Sample inspection welcome.', '["/images/shop-demo-2.svg"]', 1],
      ['groundnut', 'Groundnut / Peanut', 'Kadiri-6 (K6)', 40, 'Quintals', 6400, 'Bold Pods • High Oil Content', '2026-12-12', 'High-yield Kadiri-6 groundnut pods sorted and stored in dry shed.', '["/images/shop-demo-3.svg"]', 0],
    ];
    for (const y of sampleYields) {
      await rawRun(
        `INSERT INTO crop_yields (farmer_id, crop_category, crop_name, variety_type, quantity, unit, price_per_unit, quality_grade, harvest_date, description, photos_json, location_name, latitude, longitude, contact_number, delivery_available, is_available, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active', ?, ?)`,
        [farmerRow.id, ...y.slice(0, 10), farmerRow.location_name || 'Mangalagiri, Guntur', farmerRow.latitude || 16.4307, farmerRow.longitude || 80.5683, farmerRow.phone, y[10], now, now]
      );
    }
  }

  const equipCount = await rawGet(`SELECT COUNT(*) AS cnt FROM farm_equipment`);
  if (Number(equipCount?.cnt || 0) === 0 && (shopOwnerRow || farmerRow)) {
    const sellerA = shopOwnerRow || farmerRow;
    const sellerB = farmerRow || shopOwnerRow;
    const seedItems = [
      [sellerB.id, 'tractors', 'Tractor', 'Mahindra 575 DI Tractor (45 HP, 2021)', 'Mahindra', 'second_hand', 465000, 1, 1, 'Well-maintained 45 HP tractor with 1,450 hours run, good tyres, and cultivator attachment.', 0],
      [sellerA.id, 'pumps', 'Submersible Borewell Pump', 'Kirloskar 5HP Submersible Water Pump Set', 'Kirloskar', 'first_hand', 28500, 0, 6, 'Brand new copper-winding 5HP 3-phase borewell pump with warranty and starter box.', 1],
      [sellerA.id, 'pipes', 'HDPE Agriculture Pipe', 'HDPE Irrigation Pipe 90mm (500m Bundle)', 'Jain Irrigation', 'first_hand', 19500, 1, 12, 'UV-stabilized ISI-mark 6 kg/cm2 HDPE sprinkler & drip mainline pipes.', 1],
      [sellerB.id, 'livestock', 'Milking Buffalo (Murrah / Mehsana)', 'Healthy Murrah Milking Buffalo (12L/day)', 'Murrah Breed', 'second_hand', 82000, 1, 2, 'Vaccinated 4-year-old Murrah buffalo giving 12 liters milk daily, gentle temperament.', 0],
      [sellerB.id, 'bull_carts', 'Tyre Bull Cart', 'Heavy-Duty Iron & Tyre Bull Cart (Double Yoke)', 'Local Agro Forge', 'second_hand', 26000, 1, 1, 'Strong steel-frame bullock cart with MRF heavy-load tyres, ready for harvest transport.', 0],
    ];
    for (const eq of seedItems) {
      const sUser = eq[0] === sellerA.id ? sellerA : sellerB;
      await rawRun(
        `INSERT INTO farm_equipment (seller_id, category, sub_type, title, brand_or_breed, condition, price, negotiable, quantity, description, photos_json, location_name, latitude, longitude, contact_number, delivery_available, is_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, 1, ?, ?)`,
        [...eq.slice(0, 10), sUser.location_name || 'Mangalagiri, Guntur', sUser.latitude || 16.4307, sUser.longitude || 80.5683, sUser.phone, eq[10], now, now]
      );
    }
  }
}

export async function ensureReady() {
  if (!initPromise) {
    initPromise = initializeSchemaAndSeed().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
