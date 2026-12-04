import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, logActivity } from './db.js';
import { hashPassword, verifyPassword, signToken, verifyToken, extractBearer } from './auth.js';
import { createAdminRouter } from './admin-routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const uploadsDir = path.join(rootDir, 'public', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null;
  }
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function requireUser(roles = []) {
  return (req, res, next) => {
    const token = extractBearer(req);
    const decoded = verifyToken(token, false);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    const user = db.prepare(`SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE id = ?`).get(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    }
    if (roles.length > 0 && !roles.includes(user.role)) {
      return res.status(403).json({ error: 'Access denied for your account role.' });
    }
    req.user = user;
    next();
  };
}

export function createPublicApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.use('/images', express.static(path.join(rootDir, 'public', 'images')));
  app.use('/uploads', express.static(uploadsDir));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: "Farmer's Connect Public Portal" });
  });

  app.get('/api/site-status', (_req, res) => {
    const rows = db.prepare(`SELECT key, value FROM site_settings`).all();
    const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({
      maintenance_mode: settings.maintenance_mode === 'true',
      announcement: settings.announcement || '',
    });
  });

  // Private owner-only control API (unlisted in public UI; requires secret code + admin mail/password)
  app.use('/api/private-control', createAdminRouter());

  // Check maintenance mode for non-status APIs
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path === '/site-status') return next();
    const row = db.prepare(`SELECT value FROM site_settings WHERE key = 'maintenance_mode'`).get();
    if (row?.value === 'true') {
      return res.status(503).json({
        error: "Farmer's Connect is temporarily under maintenance by the administrator. Please check back shortly.",
        maintenance: true,
      });
    }
    next();
  });

  // Auth: Register (ONLY farmer or shop_owner)
  app.post('/api/auth/register', (req, res) => {
    const { role, name, phone, email, password, location_name, latitude, longitude } = req.body || {};
    if (!['farmer', 'shop_owner'].includes(role)) {
      return res.status(400).json({ error: 'Role must be farmer or shop_owner.' });
    }
    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone number, and password are required.' });
    }
    const cleanPhone = String(phone).replace(/\s+/g, '');
    if (cleanPhone.length < 8) {
      return res.status(400).json({ error: 'Please enter a valid contact phone number.' });
    }
    const existing = db.prepare(`SELECT id FROM users WHERE phone = ?`).get(cleanPhone);
    if (existing) {
      return res.status(409).json({ error: 'An account with this phone number already exists.' });
    }

    const now = new Date().toISOString();
    const lat = typeof latitude === 'number' ? latitude : (latitude ? Number(latitude) : 16.4307);
    const lng = typeof longitude === 'number' ? longitude : (longitude ? Number(longitude) : 80.5683);

    const result = db.prepare(`
      INSERT INTO users (role, name, phone, email, password_hash, location_name, latitude, longitude, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(
      role,
      String(name).trim(),
      cleanPhone,
      email ? String(email).trim() : null,
      hashPassword(String(password)),
      location_name ? String(location_name).trim() : 'Guntur Region',
      Number.isFinite(lat) ? lat : 16.4307,
      Number.isFinite(lng) ? lng : 80.5683,
      now
    );

    const userId = Number(result.lastInsertRowid);
    const user = db.prepare(`SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE id = ?`).get(userId);
    const token = signToken({ userId: user.id, role: user.role }, false);

    logActivity(role, user.name, 'user_registered', `${role === 'shop_owner' ? 'Shop Owner' : 'Farmer'} registered (${user.phone})`);
    res.status(201).json({ token, user });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { phone, password, role } = req.body || {};
    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone number and password are required.' });
    }
    const cleanPhone = String(phone).replace(/\s+/g, '');
    const user = db.prepare(`SELECT * FROM users WHERE phone = ?`).get(cleanPhone);
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      return res.status(401).json({ error: 'Invalid phone number or password.' });
    }
    if (role && user.role !== role) {
      return res.status(403).json({
        error: `This phone number is registered as a ${user.role === 'shop_owner' ? 'Shop Owner' : 'Farmer'}. Please switch to the correct login tab.`,
      });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Your account is currently suspended. Please contact support.' });
    }
    const token = signToken({ userId: user.id, role: user.role }, false);
    const safeUser = {
      id: user.id,
      role: user.role,
      name: user.name,
      phone: user.phone,
      email: user.email,
      location_name: user.location_name,
      latitude: user.latitude,
      longitude: user.longitude,
      status: user.status,
      created_at: user.created_at,
    };
    res.json({ token, user: safeUser });
  });

  app.get('/api/auth/me', requireUser(), (req, res) => {
    res.json({ user: req.user });
  });

  app.put('/api/auth/profile', requireUser(), (req, res) => {
    const { name, email, location_name, latitude, longitude } = req.body || {};
    const lat = latitude !== undefined && latitude !== null ? Number(latitude) : req.user.latitude;
    const lng = longitude !== undefined && longitude !== null ? Number(longitude) : req.user.longitude;
    db.prepare(`
      UPDATE users SET name = ?, email = ?, location_name = ?, latitude = ?, longitude = ? WHERE id = ?
    `).run(
      name ? String(name).trim() : req.user.name,
      email !== undefined ? String(email || '').trim() : req.user.email,
      location_name !== undefined ? String(location_name || '').trim() : req.user.location_name,
      Number.isFinite(lat) ? lat : req.user.latitude,
      Number.isFinite(lng) ? lng : req.user.longitude,
      req.user.id
    );
    const updated = db.prepare(`SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE id = ?`).get(req.user.id);
    res.json({ user: updated });
  });

  // Image upload for Shop Photos (base64 data URL -> saved file in public/uploads/)
  app.post('/api/upload', requireUser(['shop_owner']), (req, res) => {
    const { filename, dataUrl } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'Image data is required.' });
    }
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPG, or WEBP images are supported.' });
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must be under 5 MB.' });
    }
    const safeName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, safeName), buffer);
    res.json({ url: `/uploads/${safeName}`, originalName: filename || safeName });
  });

  // Barcode Lookup
  app.get('/api/barcode/:code', requireUser(['shop_owner']), (req, res) => {
    const code = String(req.params.code || '').trim();
    const catalogItem = db.prepare(`SELECT * FROM barcode_catalog WHERE barcode = ?`).get(code);
    if (catalogItem) {
      return res.json({ found: true, source: 'catalog', product: catalogItem });
    }
    const existingProduct = db.prepare(`
      SELECT barcode, name, brand, category, net_weight, price AS mrp, description, dosage
      FROM products WHERE barcode = ? ORDER BY id DESC LIMIT 1
    `).get(code);
    if (existingProduct) {
      return res.json({ found: true, source: 'existing', product: existingProduct });
    }
    res.json({ found: false, barcode: code });
  });

  app.get('/api/barcode-catalog', requireUser(['shop_owner']), (_req, res) => {
    const items = db.prepare(`SELECT * FROM barcode_catalog ORDER BY category, name`).all();
    res.json({ items });
  });

  // Shop Owner: Get my shop, products, inquiries
  app.get('/api/shop/my', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) {
      return res.json({ shop: null, products: [], inquiries: [] });
    }
    const products = db.prepare(`SELECT * FROM products WHERE shop_id = ? ORDER BY updated_at DESC, id DESC`).all(shop.id);
    const inquiries = db.prepare(`
      SELECT i.*, u.name AS farmer_name, u.phone AS farmer_phone, u.location_name AS farmer_location,
             p.name AS product_name, p.net_weight AS product_net_weight
      FROM inquiries i
      JOIN users u ON u.id = i.farmer_id
      LEFT JOIN products p ON p.id = i.product_id
      WHERE i.shop_id = ?
      ORDER BY i.created_at DESC
    `).all(shop.id);

    res.json({
      shop: { ...shop, photos: JSON.parse(shop.photos_json || '[]') },
      products,
      inquiries,
    });
  });

  // Shop Owner: Create or update shop profile
  app.put('/api/shop/my', requireUser(['shop_owner']), (req, res) => {
    const {
      shop_name,
      contact_number,
      whatsapp_number,
      address,
      city,
      district,
      pincode,
      latitude,
      longitude,
      delivery_available,
      delivery_notes,
      photos,
    } = req.body || {};

    if (!shop_name || !contact_number || !address || !city) {
      return res.status(400).json({ error: 'Shop name, contact number, address, and city are required.' });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    const safeLat = Number.isFinite(lat) ? lat : 16.4307;
    const safeLng = Number.isFinite(lng) ? lng : 80.5683;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${safeLat},${safeLng}`;
    const photosJson = JSON.stringify(Array.isArray(photos) ? photos : []);
    const now = new Date().toISOString();

    const existing = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (existing) {
      db.prepare(`
        UPDATE shops
        SET shop_name = ?, contact_number = ?, whatsapp_number = ?, address = ?, city = ?, district = ?, pincode = ?,
            latitude = ?, longitude = ?, google_maps_url = ?, delivery_available = ?, delivery_notes = ?, photos_json = ?, updated_at = ?
        WHERE id = ?
      `).run(
        String(shop_name).trim(),
        String(contact_number).trim(),
        whatsapp_number ? String(whatsapp_number).trim() : String(contact_number).trim(),
        String(address).trim(),
        String(city).trim(),
        district ? String(district).trim() : '',
        pincode ? String(pincode).trim() : '',
        safeLat,
        safeLng,
        mapsUrl,
        delivery_available ? 1 : 0,
        delivery_notes ? String(delivery_notes).trim() : '',
        photosJson,
        now,
        existing.id
      );
      logActivity('shop_owner', req.user.name, 'shop_updated', `Updated shop profile: ${shop_name}`);
    } else {
      db.prepare(`
        INSERT INTO shops (owner_id, shop_name, contact_number, whatsapp_number, address, city, district, pincode, latitude, longitude, google_maps_url, delivery_available, delivery_notes, photos_json, status, verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?)
      `).run(
        req.user.id,
        String(shop_name).trim(),
        String(contact_number).trim(),
        whatsapp_number ? String(whatsapp_number).trim() : String(contact_number).trim(),
        String(address).trim(),
        String(city).trim(),
        district ? String(district).trim() : '',
        pincode ? String(pincode).trim() : '',
        safeLat,
        safeLng,
        mapsUrl,
        delivery_available ? 1 : 0,
        delivery_notes ? String(delivery_notes).trim() : '',
        photosJson,
        now,
        now
      );
      logActivity('shop_owner', req.user.name, 'shop_created', `Registered new shop: ${shop_name} (${city})`);
    }

    const updated = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    res.json({ shop: { ...updated, photos: JSON.parse(updated.photos_json || '[]') } });
  });

  // Shop Owner: Add product
  app.post('/api/shop/products', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) {
      return res.status(400).json({ error: 'Please complete your shop profile before adding products.' });
    }
    const { barcode, name, brand, category, net_weight, price, quantity, description, dosage, is_published } = req.body || {};
    if (!name || !brand || !['fertilizers', 'pesticides', 'insecticides'].includes(category) || !net_weight) {
      return res.status(400).json({ error: 'Product name, brand, category, and net weight are required.' });
    }
    const numPrice = Number(price);
    const numQty = Math.max(0, Math.floor(Number(quantity ?? 1)));
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      return res.status(400).json({ error: 'Please enter a valid price.' });
    }

    const now = new Date().toISOString();
    const cleanBarcode = barcode ? String(barcode).trim() : null;
    const isAvail = numQty > 0 ? 1 : 0;

    const result = db.prepare(`
      INSERT INTO products (shop_id, barcode, name, brand, category, net_weight, price, quantity, description, dosage, is_available, is_published, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      shop.id,
      cleanBarcode,
      String(name).trim(),
      String(brand).trim(),
      category,
      String(net_weight).trim(),
      numPrice,
      numQty,
      description ? String(description).trim() : '',
      dosage ? String(dosage).trim() : '',
      isAvail,
      is_published ? 1 : 0,
      now,
      now
    );

    if (cleanBarcode) {
      db.prepare(`
        INSERT OR IGNORE INTO barcode_catalog (barcode, name, brand, category, net_weight, mrp, description, dosage)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        cleanBarcode,
        String(name).trim(),
        String(brand).trim(),
        category,
        String(net_weight).trim(),
        numPrice,
        description ? String(description).trim() : 'Agricultural product',
        dosage ? String(dosage).trim() : ''
      );
    }

    const product = db.prepare(`SELECT * FROM products WHERE id = ?`).get(Number(result.lastInsertRowid));
    logActivity('shop_owner', req.user.name, 'product_added', `Added ${product.name} (${product.category}) to ${shop.shop_name}`);
    res.status(201).json({ product });
  });

  // Shop Owner: Update product (quantity +/-, availability, details)
  app.put('/api/shop/products/:id', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });

    const existing = db.prepare(`SELECT * FROM products WHERE id = ? AND shop_id = ?`).get(Number(req.params.id), shop.id);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });

    const { name, brand, category, net_weight, price, quantity, description, dosage, is_available, is_published } = req.body || {};
    const nextQty = quantity !== undefined ? Math.max(0, Math.floor(Number(quantity))) : existing.quantity;
    const nextAvail = is_available !== undefined ? (is_available ? 1 : 0) : (nextQty > 0 ? 1 : 0);
    const nextPub = is_published !== undefined ? (is_published ? 1 : 0) : existing.is_published;
    const nextCat = category && ['fertilizers', 'pesticides', 'insecticides'].includes(category) ? category : existing.category;
    const nextPrice = price !== undefined && Number(price) > 0 ? Number(price) : existing.price;

    db.prepare(`
      UPDATE products
      SET name = ?, brand = ?, category = ?, net_weight = ?, price = ?, quantity = ?, description = ?, dosage = ?, is_available = ?, is_published = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name ? String(name).trim() : existing.name,
      brand ? String(brand).trim() : existing.brand,
      nextCat,
      net_weight ? String(net_weight).trim() : existing.net_weight,
      nextPrice,
      nextQty,
      description !== undefined ? String(description || '').trim() : existing.description,
      dosage !== undefined ? String(dosage || '').trim() : existing.dosage,
      nextAvail,
      nextPub,
      new Date().toISOString(),
      existing.id
    );

    const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(existing.id);
    res.json({ product: updated });
  });

  // Shop Owner: Save & Publish product list
  app.post('/api/shop/products/publish', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) return res.status(400).json({ error: 'Shop profile is required first.' });

    const { productIds } = req.body || {};
    const now = new Date().toISOString();
    if (Array.isArray(productIds) && productIds.length > 0) {
      const stmt = db.prepare(`UPDATE products SET is_published = 1, updated_at = ? WHERE id = ? AND shop_id = ?`);
      for (const pid of productIds) {
        stmt.run(now, Number(pid), shop.id);
      }
    } else {
      db.prepare(`UPDATE products SET is_published = 1, updated_at = ? WHERE shop_id = ?`).run(now, shop.id);
    }

    const products = db.prepare(`SELECT * FROM products WHERE shop_id = ? ORDER BY updated_at DESC`).all(shop.id);
    logActivity('shop_owner', req.user.name, 'products_published', `Published ${products.filter((p) => p.is_published).length} products for ${shop.shop_name}`);
    res.json({ products, message: 'Product list saved and published to farmers!' });
  });

  app.delete('/api/shop/products/:id', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    const info = db.prepare(`DELETE FROM products WHERE id = ? AND shop_id = ?`).run(Number(req.params.id), shop.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Product not found.' });
    res.json({ deleted: true });
  });

  app.put('/api/shop/inquiries/:id', requireUser(['shop_owner']), (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE owner_id = ?`).get(req.user.id);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    const status = req.body?.status === 'responded' ? 'responded' : 'new';
    db.prepare(`UPDATE inquiries SET status = ? WHERE id = ? AND shop_id = ?`).run(status, Number(req.params.id), shop.id);
    res.json({ ok: true });
  });

  // Farmer: Categories summary
  app.get('/api/farmer/categories', requireUser(['farmer']), (_req, res) => {
    const rows = db.prepare(`
      SELECT p.category, COUNT(*) AS total_products,
             SUM(CASE WHEN p.is_available = 1 AND p.quantity > 0 THEN 1 ELSE 0 END) AS available_products,
             COUNT(DISTINCT p.shop_id) AS shop_count
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN users u ON u.id = s.owner_id
      WHERE p.is_published = 1 AND s.status = 'active' AND u.status = 'active'
      GROUP BY p.category
    `).all();
    res.json({ categories: rows });
  });

  // Farmer: Browse products by category / search with shop distance
  app.get('/api/farmer/products', requireUser(['farmer']), (req, res) => {
    const category = req.query.category ? String(req.query.category).toLowerCase() : null;
    const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
    const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
    const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;

    let sql = `
      SELECT p.*, s.shop_name, s.contact_number, s.whatsapp_number, s.address, s.city, s.district, s.pincode,
             s.latitude AS shop_lat, s.longitude AS shop_lng, s.google_maps_url, s.delivery_available, s.delivery_notes, s.photos_json, s.verified
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN users u ON u.id = s.owner_id
      WHERE p.is_published = 1 AND s.status = 'active' AND u.status = 'active'
    `;
    const params = [];
    if (category && ['fertilizers', 'pesticides', 'insecticides'].includes(category)) {
      sql += ` AND p.category = ?`;
      params.push(category);
    }
    const rows = db.prepare(sql).all(...params);

    const enriched = rows
      .filter((r) => {
        if (!search) return true;
        return (
          r.name.toLowerCase().includes(search) ||
          r.brand.toLowerCase().includes(search) ||
          (r.description || '').toLowerCase().includes(search) ||
          r.shop_name.toLowerCase().includes(search) ||
          r.city.toLowerCase().includes(search)
        );
      })
      .map((r) => ({
        ...r,
        photos: JSON.parse(r.photos_json || '[]'),
        distance_km: haversineKm(lat, lng, r.shop_lat, r.shop_lng),
      }))
      .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));

    res.json({ products: enriched });
  });

  // Farmer: Single product details
  app.get('/api/farmer/products/:id', requireUser(['farmer']), (req, res) => {
    const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
    const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
    const row = db.prepare(`
      SELECT p.*, s.shop_name, s.contact_number, s.whatsapp_number, s.address, s.city, s.district, s.pincode,
             s.latitude AS shop_lat, s.longitude AS shop_lng, s.google_maps_url, s.delivery_available, s.delivery_notes, s.photos_json, s.verified
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN users u ON u.id = s.owner_id
      WHERE p.id = ? AND p.is_published = 1 AND s.status = 'active' AND u.status = 'active'
    `).get(Number(req.params.id));

    if (!row) return res.status(404).json({ error: 'Product not found or currently unavailable.' });
    res.json({
      product: {
        ...row,
        photos: JSON.parse(row.photos_json || '[]'),
        distance_km: haversineKm(lat, lng, row.shop_lat, row.shop_lng),
      },
    });
  });

  // Farmer: Find nearby shops based on location (and optional category / product search)
  app.get('/api/farmer/nearby-shops', requireUser(['farmer']), (req, res) => {
    const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
    const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
    const category = req.query.category ? String(req.query.category).toLowerCase() : '';
    const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
    const deliveryOnly = req.query.deliveryOnly === 'true';

    const shops = db.prepare(`
      SELECT s.*, u.name AS owner_name
      FROM shops s
      JOIN users u ON u.id = s.owner_id
      WHERE s.status = 'active' AND u.status = 'active'
    `).all();

    const prodStmt = db.prepare(`
      SELECT * FROM products WHERE shop_id = ? AND is_published = 1
    `);

    const results = shops
      .filter((s) => (!deliveryOnly || s.delivery_available === 1))
      .map((s) => {
        const allProds = prodStmt.all(s.id);
        const matchingProds = allProds.filter((p) => {
          const catMatch = !category || p.category === category;
          const searchMatch =
            !search ||
            p.name.toLowerCase().includes(search) ||
            p.brand.toLowerCase().includes(search) ||
            s.shop_name.toLowerCase().includes(search) ||
            s.city.toLowerCase().includes(search);
          return catMatch && searchMatch;
        });

        const availableCount = matchingProds.filter((p) => p.is_available === 1 && p.quantity > 0).length;
        return {
          ...s,
          photos: JSON.parse(s.photos_json || '[]'),
          distance_km: haversineKm(lat, lng, s.latitude, s.longitude),
          matching_products: matchingProds,
          total_published: allProds.length,
          available_count: availableCount,
        };
      })
      .filter((s) => !category || s.matching_products.length > 0)
      .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));

    res.json({ shops: results, searchLocation: { lat, lng } });
  });

  // Farmer: Shop details
  app.get('/api/farmer/shops/:id', requireUser(['farmer']), (req, res) => {
    const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
    const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;
    const shop = db.prepare(`
      SELECT s.*, u.name AS owner_name
      FROM shops s
      JOIN users u ON u.id = s.owner_id
      WHERE s.id = ? AND s.status = 'active' AND u.status = 'active'
    `).get(Number(req.params.id));

    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    const products = db.prepare(`SELECT * FROM products WHERE shop_id = ? AND is_published = 1 ORDER BY category, name`).all(shop.id);
    res.json({
      shop: {
        ...shop,
        photos: JSON.parse(shop.photos_json || '[]'),
        distance_km: haversineKm(lat, lng, shop.latitude, shop.longitude),
      },
      products,
    });
  });

  // Farmer: Contact / call / delivery check log
  app.post('/api/farmer/inquiries', requireUser(['farmer']), (req, res) => {
    const { shop_id, product_id, contact_type, message, needs_delivery } = req.body || {};
    if (!shop_id) return res.status(400).json({ error: 'Shop ID is required.' });
    const shop = db.prepare(`SELECT id, shop_name FROM shops WHERE id = ?`).get(Number(shop_id));
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });

    const now = new Date().toISOString();
    const resInsert = db.prepare(`
      INSERT INTO inquiries (farmer_id, shop_id, product_id, contact_type, message, needs_delivery, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'new', ?)
    `).run(
      req.user.id,
      shop.id,
      product_id ? Number(product_id) : null,
      contact_type || 'inquiry',
      message ? String(message).trim() : 'Requested product & delivery availability',
      needs_delivery ? 1 : 0,
      now
    );

    logActivity(
      'farmer',
      req.user.name,
      'farmer_contacted_shop',
      `Farmer contacted ${shop.shop_name} (${contact_type || 'inquiry'}${needs_delivery ? ', requested delivery' : ''})`
    );
    res.status(201).json({ id: Number(resInsert.lastInsertRowid), ok: true });
  });

  app.get('/api/farmer/inquiries', requireUser(['farmer']), (req, res) => {
    const rows = db.prepare(`
      SELECT i.*, s.shop_name, s.contact_number, p.name AS product_name
      FROM inquiries i
      JOIN shops s ON s.id = i.shop_id
      LEFT JOIN products p ON p.id = i.product_id
      WHERE i.farmer_id = ?
      ORDER BY i.created_at DESC
    `).all(req.user.id);
    res.json({ inquiries: rows });
  });

  // Serve built React frontend if present (NOT admin — admin is only on separate admin server!)
  const distDir = path.join(rootDir, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
