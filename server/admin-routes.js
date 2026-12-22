import express from 'express';
import { dbAll, dbGet, dbRun, logActivity } from './db.js';
import { signToken, verifyToken, extractBearer } from './auth.js';
import { checkAdminCode, checkAdminCredentials } from './admin-config.js';
import { saveImageFromDataUrl } from './image-store.js';
import {
  bumpAppUpdatedAt,
  createNotification,
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from './notifications.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function requireAdmin(req, res, next) {
  const token = extractBearer(req);
  const decoded = verifyToken(token, true);
  if (!decoded || decoded.role !== 'admin') {
    return res.status(401).json({ error: 'Private Admin authorization required.' });
  }
  req.admin = decoded;
  next();
}

export function createAdminRouter() {
  const router = express.Router();

  router.post(
    '/verify-code',
    wrap(async (req, res) => {
      const { accessKey } = req.body || {};
      if (!checkAdminCode(accessKey)) {
        return res.status(403).json({ error: 'Invalid secret access code.' });
      }
      res.json({ verified: true });
    })
  );

  router.post(
    '/login',
    wrap(async (req, res) => {
      const { username, password, accessKey } = req.body || {};
      if (!checkAdminCredentials(username, password, accessKey)) {
        return res.status(401).json({ error: 'Invalid email ID, password, or secret code.' });
      }
      const token = signToken({ role: 'admin', username }, true);
      await logActivity('admin', username, 'admin_login', 'Admin signed in to control console.');
      res.json({ token, admin: { username, role: 'admin' } });
    })
  );

  router.get('/me', requireAdmin, (req, res) => {
    res.json({ admin: { username: req.admin.username, role: 'admin' } });
  });

  router.get(
    '/notifications',
    requireAdmin,
    wrap(async (_req, res) => {
      const data = await getAdminNotifications();
      res.json(data);
    })
  );

  router.post(
    '/notifications/:id/read',
    requireAdmin,
    wrap(async (req, res) => {
      await markAdminNotificationRead(req.params.id);
      res.json({ ok: true });
    })
  );

  router.post(
    '/notifications/read-all',
    requireAdmin,
    wrap(async (_req, res) => {
      await markAllAdminNotificationsRead();
      res.json({ ok: true });
    })
  );

  router.post(
    '/notifications/broadcast',
    requireAdmin,
    wrap(async (req, res) => {
      const { recipientRole = 'all', title, message } = req.body || {};
      if (!title || !message) {
        return res.status(400).json({ error: 'Notification title and message are required.' });
      }
      const role = ['all', 'farmer', 'shop_owner', 'merchant'].includes(recipientRole) ? recipientRole : 'all';
      await bumpAppUpdatedAt();
      const created = await createNotification({
        recipientRole: role,
        recipientUserId: null,
        eventType: 'app_update',
        title: String(title).trim(),
        message: String(message).trim(),
        linkTab: 'overview',
      });
      await logActivity('admin', 'Administrator', 'app_update_broadcast', `Sent update notification (${role}): ${title}`);
      res.status(201).json({ notification: created });
    })
  );

  router.get(
    '/overview',
    requireAdmin,
    wrap(async (_req, res) => {
      const [
        farmersRow,
        shopOwnersRow,
        shopsTotalRow,
        shopsActiveRow,
        productsTotalRow,
        productsPublishedRow,
        inquiriesTotalRow,
        catalogTotalRow,
        feedbackOpenRow,
        categoryStats,
        settingsRows,
        logs,
      ] = await Promise.all([
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'farmer'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'shop_owner'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM shops`),
        dbGet(`SELECT COUNT(*) AS cnt FROM shops WHERE status = 'active'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM products`),
        dbGet(`SELECT COUNT(*) AS cnt FROM products WHERE is_published = 1`),
        dbGet(`SELECT COUNT(*) AS cnt FROM inquiries`),
        dbGet(`SELECT COUNT(*) AS cnt FROM barcode_catalog`),
        dbGet(`SELECT COUNT(*) AS cnt FROM feedback_queries WHERE status = 'open'`),
        dbAll(`SELECT category, COUNT(*) AS count, SUM(quantity) AS total_stock FROM products GROUP BY category`),
        dbAll(`SELECT key, value FROM site_settings`),
        dbAll(`SELECT * FROM activity_logs ORDER BY id DESC LIMIT 40`),
      ]);

      const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

      res.json({
        stats: {
          farmers: Number(farmersRow?.cnt || 0),
          shopOwners: Number(shopOwnersRow?.cnt || 0),
          shopsTotal: Number(shopsTotalRow?.cnt || 0),
          shopsActive: Number(shopsActiveRow?.cnt || 0),
          productsTotal: Number(productsTotalRow?.cnt || 0),
          productsPublished: Number(productsPublishedRow?.cnt || 0),
          inquiriesTotal: Number(inquiriesTotalRow?.cnt || 0),
          catalogTotal: Number(catalogTotalRow?.cnt || 0),
          feedbackOpen: Number(feedbackOpenRow?.cnt || 0),
        },
        categoryStats: categoryStats.map((c) => ({
          ...c,
          count: Number(c.count || 0),
          total_stock: Number(c.total_stock || 0),
        })),
        settings: {
          maintenance_mode: settings.maintenance_mode === 'true',
          announcement: settings.announcement || '',
        },
        logs,
      });
    })
  );

  router.put(
    '/settings',
    requireAdmin,
    wrap(async (req, res) => {
      const { maintenance_mode, announcement } = req.body || {};
      await bumpAppUpdatedAt();
      if (maintenance_mode !== undefined) {
        await dbRun(
          `INSERT INTO site_settings (key, value) VALUES ('maintenance_mode', ?)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          [maintenance_mode ? 'true' : 'false']
        );
        await logActivity('admin', 'Administrator', 'maintenance_toggled', `Maintenance mode set to ${maintenance_mode ? 'ON' : 'OFF'}`);
      }
      if (announcement !== undefined) {
        const cleanAnn = String(announcement || '').trim();
        await dbRun(
          `INSERT INTO site_settings (key, value) VALUES ('announcement', ?)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          [cleanAnn]
        );
        if (cleanAnn) {
          await createNotification({
            recipientRole: 'all',
            recipientUserId: null,
            eventType: 'app_update',
            title: "Website Update / Announcement",
            message: cleanAnn,
            linkTab: 'overview',
          });
        }
        await logActivity('admin', 'Administrator', 'announcement_updated', 'Updated public website announcement banner.');
      }
      res.json({ ok: true });
    })
  );

  router.get(
    '/users',
    requireAdmin,
    wrap(async (_req, res) => {
      const users = await dbAll(`
        SELECT u.id, u.role, u.name, u.phone, u.email, u.location_name, u.status, u.created_at,
               s.shop_name, s.id AS shop_id
        FROM users u
        LEFT JOIN shops s ON s.owner_id = u.id
        ORDER BY u.id DESC
      `);
      res.json({ users });
    })
  );

  router.put(
    '/users/:id/status',
    requireAdmin,
    wrap(async (req, res) => {
      const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
      const user = await dbGet(`SELECT id, name, role FROM users WHERE id = ?`, [Number(req.params.id)]);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      await dbRun(`UPDATE users SET status = ? WHERE id = ?`, [status, user.id]);
      await logActivity('admin', 'Administrator', 'user_status_changed', `Set ${user.role} "${user.name}" status to ${status}`);
      res.json({ ok: true });
    })
  );

  router.get(
    '/shops',
    requireAdmin,
    wrap(async (_req, res) => {
      const rows = await dbAll(`
        SELECT s.*, u.name AS owner_name, u.phone AS owner_phone, u.status AS owner_status,
               (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) AS product_count,
               (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_published = 1) AS published_count
        FROM shops s
        JOIN users u ON u.id = s.owner_id
        ORDER BY s.id DESC
      `);
      const shops = rows.map((s) => ({
        ...s,
        product_count: Number(s.product_count || 0),
        published_count: Number(s.published_count || 0),
        photos: JSON.parse(s.photos_json || '[]'),
      }));
      res.json({ shops });
    })
  );

  router.put(
    '/shops/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT * FROM shops WHERE id = ?`, [Number(req.params.id)]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });
      const nextStatus = req.body?.status ? (req.body.status === 'suspended' ? 'suspended' : 'active') : shop.status;
      const nextVerified = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : shop.verified;
      await dbRun(`UPDATE shops SET status = ?, verified = ?, updated_at = ? WHERE id = ?`, [
        nextStatus,
        nextVerified,
        new Date().toISOString(),
        shop.id,
      ]);
      await logActivity('admin', 'Administrator', 'shop_moderated', `Updated "${shop.shop_name}" (status=${nextStatus}, verified=${nextVerified})`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/shops/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const shop = await dbGet(`SELECT id, shop_name FROM shops WHERE id = ?`, [Number(req.params.id)]);
      if (!shop) return res.status(404).json({ error: 'Shop not found.' });
      await dbRun(`DELETE FROM shops WHERE id = ?`, [shop.id]);
      await logActivity('admin', 'Administrator', 'shop_deleted', `Removed shop "${shop.shop_name}"`);
      res.json({ ok: true });
    })
  );

  router.post(
    '/upload',
    requireAdmin,
    wrap(async (req, res) => {
      try {
        const result = await saveImageFromDataUrl(req.body || {});
        res.json(result);
      } catch (err) {
        res.status(err.status || 400).json({ error: err.message });
      }
    })
  );

  router.get(
    '/products',
    requireAdmin,
    wrap(async (_req, res) => {
      const products = await dbAll(`
        SELECT p.*, s.shop_name, s.city
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        ORDER BY p.id DESC
      `);
      res.json({ products });
    })
  );

  router.put(
    '/products/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const prod = await dbGet(`SELECT * FROM products WHERE id = ?`, [Number(req.params.id)]);
      if (!prod) return res.status(404).json({ error: 'Product not found.' });
      const isAvail = req.body?.is_available !== undefined ? (req.body.is_available ? 1 : 0) : prod.is_available;
      const isPub = req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : prod.is_published;
      const nextImage =
        req.body?.image_url !== undefined
          ? (req.body.image_url ? String(req.body.image_url).trim() : null)
          : prod.image_url;
      await dbRun(`UPDATE products SET is_available = ?, is_published = ?, image_url = ?, updated_at = ? WHERE id = ?`, [
        isAvail,
        isPub,
        nextImage,
        new Date().toISOString(),
        prod.id,
      ]);
      await logActivity('admin', 'Administrator', 'product_moderated', `Updated product "${prod.name}" (published=${isPub}, available=${isAvail})`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/products/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const prod = await dbGet(`SELECT id, name FROM products WHERE id = ?`, [Number(req.params.id)]);
      if (!prod) return res.status(404).json({ error: 'Product not found.' });
      await dbRun(`DELETE FROM products WHERE id = ?`, [prod.id]);
      await logActivity('admin', 'Administrator', 'product_deleted', `Deleted product "${prod.name}"`);
      res.json({ ok: true });
    })
  );

  router.get(
    '/inquiries',
    requireAdmin,
    wrap(async (_req, res) => {
      const inquiries = await dbAll(`
        SELECT i.*, f.name AS farmer_name, f.phone AS farmer_phone, s.shop_name, p.name AS product_name
        FROM inquiries i
        JOIN users f ON f.id = i.farmer_id
        JOIN shops s ON s.id = i.shop_id
        LEFT JOIN products p ON p.id = i.product_id
        ORDER BY i.id DESC
      `);
      res.json({ inquiries });
    })
  );

  router.get(
    '/catalog',
    requireAdmin,
    wrap(async (_req, res) => {
      const items = await dbAll(`SELECT * FROM barcode_catalog ORDER BY category, name`);
      res.json({ items });
    })
  );

  router.post(
    '/catalog',
    requireAdmin,
    wrap(async (req, res) => {
      const { barcode, name, brand, category, net_weight, mrp, description, dosage, image_url } = req.body || {};
      if (!barcode || !name || !brand || !['fertilizers', 'pesticides', 'insecticides'].includes(category) || !net_weight) {
        return res.status(400).json({ error: 'Barcode, name, brand, category, and net weight are required.' });
      }
      const cleanImage = image_url ? String(image_url).trim() : null;
      await dbRun(
        `INSERT INTO barcode_catalog (barcode, name, brand, category, net_weight, mrp, description, dosage, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (barcode) DO UPDATE SET
           name = EXCLUDED.name,
           brand = EXCLUDED.brand,
           category = EXCLUDED.category,
           net_weight = EXCLUDED.net_weight,
           mrp = EXCLUDED.mrp,
           description = EXCLUDED.description,
           dosage = EXCLUDED.dosage,
           image_url = COALESCE(EXCLUDED.image_url, barcode_catalog.image_url)`,
        [
          String(barcode).trim(),
          String(name).trim(),
          String(brand).trim(),
          category,
          String(net_weight).trim(),
          Number(mrp) || 0,
          String(description || '').trim(),
          String(dosage || '').trim(),
          cleanImage,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'catalog_updated', `Saved barcode ${barcode} (${name}) in master catalog.`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/catalog/:barcode',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM barcode_catalog WHERE barcode = ?`, [String(req.params.barcode)]);
      res.json({ ok: true });
    })
  );

  router.get(
    '/feedback',
    requireAdmin,
    wrap(async (_req, res) => {
      const items = await dbAll(`SELECT * FROM feedback_queries ORDER BY id DESC`);
      res.json({ items });
    })
  );

  router.put(
    '/feedback/:id/reply',
    requireAdmin,
    wrap(async (req, res) => {
      const { admin_reply } = req.body || {};
      if (!admin_reply || !String(admin_reply).trim()) {
        return res.status(400).json({ error: 'Clarification / reply message is required.' });
      }
      const existing = await dbGet(`SELECT * FROM feedback_queries WHERE id = ?`, [Number(req.params.id)]);
      if (!existing) return res.status(404).json({ error: 'Query or feedback not found.' });

      const now = new Date().toISOString();
      const cleanReply = String(admin_reply).trim();
      await dbRun(
        `UPDATE feedback_queries SET admin_reply = ?, status = 'clarified', replied_at = ? WHERE id = ?`,
        [cleanReply, now, existing.id]
      );
      if (existing.user_id) {
        await createNotification({
          recipientRole: ['farmer', 'shop_owner', 'merchant'].includes(existing.user_role) ? existing.user_role : 'farmer',
          recipientUserId: existing.user_id,
          eventType: 'query_clarified',
          title: `Admin Clarified Your ${existing.type === 'feedback' ? 'Feedback' : 'Query / Doubt'}`,
          message: `"${existing.subject}": ${cleanReply}`,
          linkTab: 'queries',
          referenceId: existing.id,
        });
      }
      await logActivity(
        'admin',
        'Administrator',
        'clarified_user_query',
        `Clarified ${existing.type} #${existing.id} from ${existing.user_name}`
      );
      const updated = await dbGet(`SELECT * FROM feedback_queries WHERE id = ?`, [existing.id]);
      res.json({ item: updated });
    })
  );

  router.delete(
    '/feedback/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM feedback_queries WHERE id = ?`, [Number(req.params.id)]);
      res.json({ ok: true });
    })
  );

  return router;
}
