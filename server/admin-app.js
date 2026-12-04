import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, logActivity } from './db.js';
import { signToken, verifyToken, extractBearer } from './auth.js';
import { checkAdminCredentials } from './admin-config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function requireAdmin(req, res, next) {
  const token = extractBearer(req);
  const decoded = verifyToken(token, true);
  if (!decoded || decoded.role !== 'admin') {
    return res.status(401).json({ error: 'Private Admin authorization required.' });
  }
  req.admin = decoded;
  next();
}

export function createAdminApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use('/images', express.static(path.join(rootDir, 'public', 'images')));
  app.use('/uploads', express.static(path.join(rootDir, 'public', 'uploads')));

  app.post('/admin-api/login', (req, res) => {
    const { username, password, accessKey } = req.body || {};
    if (!checkAdminCredentials(username, password, accessKey)) {
      return res.status(401).json({ error: 'Invalid admin username, password, or access key.' });
    }
    const token = signToken({ role: 'admin', username }, true);
    logActivity('admin', 'Administrator', 'admin_login', 'Admin signed in via private control server.');
    res.json({ token, admin: { username, role: 'admin' } });
  });

  app.get('/admin-api/overview', requireAdmin, (_req, res) => {
    const farmers = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'farmer'`).get().cnt;
    const shopOwners = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'shop_owner'`).get().cnt;
    const shopsTotal = db.prepare(`SELECT COUNT(*) AS cnt FROM shops`).get().cnt;
    const shopsActive = db.prepare(`SELECT COUNT(*) AS cnt FROM shops WHERE status = 'active'`).get().cnt;
    const productsTotal = db.prepare(`SELECT COUNT(*) AS cnt FROM products`).get().cnt;
    const productsPublished = db.prepare(`SELECT COUNT(*) AS cnt FROM products WHERE is_published = 1`).get().cnt;
    const inquiriesTotal = db.prepare(`SELECT COUNT(*) AS cnt FROM inquiries`).get().cnt;
    const catalogTotal = db.prepare(`SELECT COUNT(*) AS cnt FROM barcode_catalog`).get().cnt;

    const categoryStats = db.prepare(`
      SELECT category, COUNT(*) AS count, SUM(quantity) AS total_stock
      FROM products GROUP BY category
    `).all();

    const settingsRows = db.prepare(`SELECT key, value FROM site_settings`).all();
    const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

    const logs = db.prepare(`SELECT * FROM activity_logs ORDER BY id DESC LIMIT 40`).all();

    res.json({
      stats: {
        farmers,
        shopOwners,
        shopsTotal,
        shopsActive,
        productsTotal,
        productsPublished,
        inquiriesTotal,
        catalogTotal,
      },
      categoryStats,
      settings: {
        maintenance_mode: settings.maintenance_mode === 'true',
        announcement: settings.announcement || '',
      },
      logs,
    });
  });

  app.put('/admin-api/settings', requireAdmin, (req, res) => {
    const { maintenance_mode, announcement } = req.body || {};
    if (maintenance_mode !== undefined) {
      db.prepare(`INSERT OR REPLACE INTO site_settings (key, value) VALUES ('maintenance_mode', ?)`).run(
        maintenance_mode ? 'true' : 'false'
      );
      logActivity('admin', 'Administrator', 'maintenance_toggled', `Maintenance mode set to ${maintenance_mode ? 'ON' : 'OFF'}`);
    }
    if (announcement !== undefined) {
      db.prepare(`INSERT OR REPLACE INTO site_settings (key, value) VALUES ('announcement', ?)`).run(
        String(announcement || '').trim()
      );
      logActivity('admin', 'Administrator', 'announcement_updated', 'Updated public website announcement banner.');
    }
    res.json({ ok: true });
  });

  app.get('/admin-api/users', requireAdmin, (_req, res) => {
    const users = db.prepare(`
      SELECT u.id, u.role, u.name, u.phone, u.email, u.location_name, u.status, u.created_at,
             s.shop_name, s.id AS shop_id
      FROM users u
      LEFT JOIN shops s ON s.owner_id = u.id
      ORDER BY u.id DESC
    `).all();
    res.json({ users });
  });

  app.put('/admin-api/users/:id/status', requireAdmin, (req, res) => {
    const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    const user = db.prepare(`SELECT id, name, role FROM users WHERE id = ?`).get(Number(req.params.id));
    if (!user) return res.status(404).json({ error: 'User not found.' });
    db.prepare(`UPDATE users SET status = ? WHERE id = ?`).run(status, user.id);
    logActivity('admin', 'Administrator', 'user_status_changed', `Set ${user.role} "${user.name}" status to ${status}`);
    res.json({ ok: true });
  });

  app.get('/admin-api/shops', requireAdmin, (_req, res) => {
    const shops = db.prepare(`
      SELECT s.*, u.name AS owner_name, u.phone AS owner_phone, u.status AS owner_status,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) AS product_count,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_published = 1) AS published_count
      FROM shops s
      JOIN users u ON u.id = s.owner_id
      ORDER BY s.id DESC
    `).all().map((s) => ({ ...s, photos: JSON.parse(s.photos_json || '[]') }));
    res.json({ shops });
  });

  app.put('/admin-api/shops/:id', requireAdmin, (req, res) => {
    const shop = db.prepare(`SELECT * FROM shops WHERE id = ?`).get(Number(req.params.id));
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    const nextStatus = req.body?.status ? (req.body.status === 'suspended' ? 'suspended' : 'active') : shop.status;
    const nextVerified = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : shop.verified;
    db.prepare(`UPDATE shops SET status = ?, verified = ?, updated_at = ? WHERE id = ?`).run(
      nextStatus,
      nextVerified,
      new Date().toISOString(),
      shop.id
    );
    logActivity('admin', 'Administrator', 'shop_moderated', `Updated "${shop.shop_name}" (status=${nextStatus}, verified=${nextVerified})`);
    res.json({ ok: true });
  });

  app.delete('/admin-api/shops/:id', requireAdmin, (req, res) => {
    const shop = db.prepare(`SELECT id, shop_name FROM shops WHERE id = ?`).get(Number(req.params.id));
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    db.prepare(`DELETE FROM shops WHERE id = ?`).run(shop.id);
    logActivity('admin', 'Administrator', 'shop_deleted', `Removed shop "${shop.shop_name}"`);
    res.json({ ok: true });
  });

  app.get('/admin-api/products', requireAdmin, (_req, res) => {
    const products = db.prepare(`
      SELECT p.*, s.shop_name, s.city
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      ORDER BY p.id DESC
    `).all();
    res.json({ products });
  });

  app.put('/admin-api/products/:id', requireAdmin, (req, res) => {
    const prod = db.prepare(`SELECT * FROM products WHERE id = ?`).get(Number(req.params.id));
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    const isAvail = req.body?.is_available !== undefined ? (req.body.is_available ? 1 : 0) : prod.is_available;
    const isPub = req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : prod.is_published;
    db.prepare(`UPDATE products SET is_available = ?, is_published = ?, updated_at = ? WHERE id = ?`).run(
      isAvail,
      isPub,
      new Date().toISOString(),
      prod.id
    );
    logActivity('admin', 'Administrator', 'product_moderated', `Updated product "${prod.name}" (published=${isPub}, available=${isAvail})`);
    res.json({ ok: true });
  });

  app.delete('/admin-api/products/:id', requireAdmin, (req, res) => {
    const prod = db.prepare(`SELECT id, name FROM products WHERE id = ?`).get(Number(req.params.id));
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    db.prepare(`DELETE FROM products WHERE id = ?`).run(prod.id);
    logActivity('admin', 'Administrator', 'product_deleted', `Deleted product "${prod.name}"`);
    res.json({ ok: true });
  });

  app.get('/admin-api/inquiries', requireAdmin, (_req, res) => {
    const inquiries = db.prepare(`
      SELECT i.*, f.name AS farmer_name, f.phone AS farmer_phone, s.shop_name, p.name AS product_name
      FROM inquiries i
      JOIN users f ON f.id = i.farmer_id
      JOIN shops s ON s.id = i.shop_id
      LEFT JOIN products p ON p.id = i.product_id
      ORDER BY i.id DESC
    `).all();
    res.json({ inquiries });
  });

  app.get('/admin-api/catalog', requireAdmin, (_req, res) => {
    const items = db.prepare(`SELECT * FROM barcode_catalog ORDER BY category, name`).all();
    res.json({ items });
  });

  app.post('/admin-api/catalog', requireAdmin, (req, res) => {
    const { barcode, name, brand, category, net_weight, mrp, description, dosage } = req.body || {};
    if (!barcode || !name || !brand || !['fertilizers', 'pesticides', 'insecticides'].includes(category) || !net_weight) {
      return res.status(400).json({ error: 'Barcode, name, brand, category, and net weight are required.' });
    }
    db.prepare(`
      INSERT OR REPLACE INTO barcode_catalog (barcode, name, brand, category, net_weight, mrp, description, dosage)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(barcode).trim(),
      String(name).trim(),
      String(brand).trim(),
      category,
      String(net_weight).trim(),
      Number(mrp) || 0,
      String(description || '').trim(),
      String(dosage || '').trim()
    );
    logActivity('admin', 'Administrator', 'catalog_updated', `Saved barcode ${barcode} (${name}) in master catalog.`);
    res.json({ ok: true });
  });

  app.delete('/admin-api/catalog/:barcode', requireAdmin, (req, res) => {
    db.prepare(`DELETE FROM barcode_catalog WHERE barcode = ?`).run(String(req.params.barcode));
    res.json({ ok: true });
  });

  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(__dirname, 'admin-console.html'));
  });

  return app;
}
