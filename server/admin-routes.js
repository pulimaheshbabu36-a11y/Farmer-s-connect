import crypto from 'node:crypto';
import express from 'express';
import { dbAll, dbGet, dbInsert, dbRun, logActivity } from './db.js';
import { signToken, verifyToken, extractBearer } from './auth.js';
import { checkAdminCode, checkAdminCredentials } from './admin-config.js';
import { saveMediaFromDataUrl } from './image-store.js';
import {
  getVerificationStatusAsync,
  getMaskedOtpSettings,
  saveOtpSettings,
  sendEmailOtp,
  sendMobileOtp,
} from './otp-service.js';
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

function safeJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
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
        merchantsRow,
        pendingApprovalsRow,
        verifiedMerchantsRow,
        shopsTotalRow,
        shopsActiveRow,
        shopsVerifiedRow,
        productsTotalRow,
        productsPublishedRow,
        inquiriesTotalRow,
        yieldsTotalRow,
        yieldsActiveRow,
        yieldOffersRow,
        equipmentTotalRow,
        equipmentInqRow,
        catalogTotalRow,
        feedbackOpenRow,
        categoryStats,
        settingsRows,
        logs,
        verificationStatus,
      ] = await Promise.all([
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'farmer'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'shop_owner'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'merchant'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE status = 'pending'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'merchant' AND admin_verified = 1`),
        dbGet(`SELECT COUNT(*) AS cnt FROM shops`),
        dbGet(`SELECT COUNT(*) AS cnt FROM shops WHERE status = 'active'`),
        dbGet(`SELECT COUNT(*) AS cnt FROM shops WHERE verified = 1`),
        dbGet(`SELECT COUNT(*) AS cnt FROM products`),
        dbGet(`SELECT COUNT(*) AS cnt FROM products WHERE is_published = 1`),
        dbGet(`SELECT COUNT(*) AS cnt FROM inquiries`),
        dbGet(`SELECT COUNT(*) AS cnt FROM crop_yields`),
        dbGet(`SELECT COUNT(*) AS cnt FROM crop_yields WHERE is_available = 1`),
        dbGet(`SELECT COUNT(*) AS cnt FROM yield_offers`),
        dbGet(`SELECT COUNT(*) AS cnt FROM farm_equipment`),
        dbGet(`SELECT COUNT(*) AS cnt FROM equipment_inquiries`),
        dbGet(`SELECT COUNT(*) AS cnt FROM barcode_catalog`),
        dbGet(`SELECT COUNT(*) AS cnt FROM feedback_queries WHERE status = 'open'`),
        dbAll(`SELECT category, COUNT(*) AS count, SUM(quantity) AS total_stock FROM products GROUP BY category`),
        dbAll(`SELECT key, value FROM site_settings`),
        dbAll(`SELECT * FROM activity_logs ORDER BY id DESC LIMIT 40`),
        getVerificationStatusAsync(),
      ]);

      const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

      res.json({
        stats: {
          farmers: Number(farmersRow?.cnt || 0),
          shopOwners: Number(shopOwnersRow?.cnt || 0),
          merchants: Number(merchantsRow?.cnt || 0),
          pendingApprovals: Number(pendingApprovalsRow?.cnt || 0),
          verifiedMerchants: Number(verifiedMerchantsRow?.cnt || 0),
          shopsTotal: Number(shopsTotalRow?.cnt || 0),
          shopsActive: Number(shopsActiveRow?.cnt || 0),
          shopsVerified: Number(shopsVerifiedRow?.cnt || 0),
          productsTotal: Number(productsTotalRow?.cnt || 0),
          productsPublished: Number(productsPublishedRow?.cnt || 0),
          inquiriesTotal: Number(inquiriesTotalRow?.cnt || 0),
          yieldsTotal: Number(yieldsTotalRow?.cnt || 0),
          yieldsActive: Number(yieldsActiveRow?.cnt || 0),
          yieldOffersTotal: Number(yieldOffersRow?.cnt || 0),
          equipmentTotal: Number(equipmentTotalRow?.cnt || 0),
          equipmentInquiriesTotal: Number(equipmentInqRow?.cnt || 0),
          catalogTotal: Number(catalogTotalRow?.cnt || 0),
          feedbackOpen: Number(feedbackOpenRow?.cnt || 0),
        },
        verificationStatus,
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
    '/otp-settings',
    requireAdmin,
    wrap(async (_req, res) => {
      const [settings, verificationStatus] = await Promise.all([
        getMaskedOtpSettings(),
        getVerificationStatusAsync(),
      ]);
      res.json({ settings, verificationStatus });
    })
  );

  router.put(
    '/otp-settings',
    requireAdmin,
    wrap(async (req, res) => {
      const verificationStatus = await saveOtpSettings(req.body || {});
      const settings = await getMaskedOtpSettings();
      await logActivity('admin', 'Administrator', 'otp_settings_updated', `Updated OTP gateways (SMS=${verificationStatus.smsProvider || 'off'}, Email=${verificationStatus.emailOtpProvider || 'off'})`);
      res.json({ ok: true, settings, verificationStatus });
    })
  );

  router.post(
    '/otp-settings/test',
    requireAdmin,
    wrap(async (req, res) => {
      const { channel, target } = req.body || {};
      const cleanTarget = String(target || '').trim();
      if (!['email', 'phone'].includes(channel) || !cleanTarget) {
        return res.status(400).json({ error: 'Choose email or phone and enter a destination to test.' });
      }
      const testCode = String(crypto.randomInt(100000, 1000000));
      try {
        const result =
          channel === 'email'
            ? await sendEmailOtp({ email: cleanTarget.toLowerCase(), code: testCode, purpose: 'register' })
            : await sendMobileOtp({ phone: cleanTarget, code: testCode, purpose: 'register' });
        res.json({ ok: true, provider: result.provider, message: `Test 6-digit OTP sent via ${result.provider}!` });
      } catch (err) {
        res.status(err.status || 502).json({ error: err.message });
      }
    })
  );

  router.get(
    '/users',
    requireAdmin,
    wrap(async (_req, res) => {
      const users = await dbAll(`
        SELECT u.id, u.role, u.name, u.phone, u.email, u.location_name,
               u.phone_verified, u.email_verified, u.admin_verified,
               u.status, u.created_at, s.shop_name, s.id AS shop_id, s.verified AS shop_verified
        FROM users u
        LEFT JOIN shops s ON s.owner_id = u.id
        ORDER BY CASE WHEN u.status = 'pending' THEN 0 ELSE 1 END, u.id DESC
      `);
      res.json({ users });
    })
  );

  router.put(
    '/users/:id/status',
    requireAdmin,
    wrap(async (req, res) => {
      const rawStatus = req.body?.status;
      const status = ['pending', 'active', 'suspended'].includes(rawStatus) ? rawStatus : 'active';
      const user = await dbGet(`SELECT id, name, role, status, admin_verified FROM users WHERE id = ?`, [Number(req.params.id)]);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      const approveOnActivate = status === 'active' && (user.status === 'pending' || req.body?.verify === true);
      const nextVerified = approveOnActivate ? 1 : Number(user.admin_verified || 0);
      await dbRun(`UPDATE users SET status = ?, admin_verified = ? WHERE id = ?`, [status, nextVerified, user.id]);
      if (user.role === 'shop_owner' && approveOnActivate) {
        await dbRun(`UPDATE shops SET verified = 1, status = 'active', updated_at = ? WHERE owner_id = ?`, [
          new Date().toISOString(),
          user.id,
        ]);
      }
      if (approveOnActivate) {
        await createNotification({
          recipientRole: user.role,
          recipientUserId: user.id,
          eventType: 'account_approved',
          title: 'Account Approved & Verified',
          message: `Welcome ${user.name}! Your account has been approved and verified by the Farmer's Connect Admin.`,
          linkTab: 'overview',
        });
      }
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'user_status_changed', `Set ${user.role} "${user.name}" status to ${status} (verified=${nextVerified})`);
      res.json({ ok: true, status, admin_verified: Boolean(nextVerified) });
    })
  );

  router.put(
    '/users/:id/verify',
    requireAdmin,
    wrap(async (req, res) => {
      const user = await dbGet(`SELECT id, name, role, admin_verified FROM users WHERE id = ?`, [Number(req.params.id)]);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      const nextVerified = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : (user.admin_verified ? 0 : 1);
      await dbRun(`UPDATE users SET admin_verified = ? WHERE id = ?`, [nextVerified, user.id]);
      if (user.role === 'shop_owner') {
        await dbRun(`UPDATE shops SET verified = ?, updated_at = ? WHERE owner_id = ?`, [
          nextVerified,
          new Date().toISOString(),
          user.id,
        ]);
      }
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'user_verified_toggled', `Set ${user.role} "${user.name}" admin_verified=${nextVerified}`);
      res.json({ ok: true, admin_verified: Boolean(nextVerified) });
    })
  );

  router.put(
    '/users/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const user = await dbGet(`SELECT * FROM users WHERE id = ?`, [Number(req.params.id)]);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      const { name, phone, email, location_name, role, status, admin_verified } = req.body || {};
      const nextRole = ['farmer', 'shop_owner', 'merchant'].includes(role) ? role : user.role;
      const nextStatus = ['pending', 'active', 'suspended'].includes(status) ? status : user.status;
      const nextVerified = admin_verified !== undefined ? (admin_verified ? 1 : 0) : Number(user.admin_verified || 0);
      await dbRun(
        `UPDATE users SET name = ?, phone = ?, email = ?, location_name = ?, role = ?, status = ?, admin_verified = ? WHERE id = ?`,
        [
          name ? String(name).trim() : user.name,
          phone ? String(phone).trim() : user.phone,
          email !== undefined ? (email ? String(email).trim() : null) : user.email,
          location_name !== undefined ? String(location_name || '').trim() : user.location_name,
          nextRole,
          nextStatus,
          nextVerified,
          user.id,
        ]
      );
      if (nextRole === 'shop_owner') {
        await dbRun(`UPDATE shops SET verified = ?, updated_at = ? WHERE owner_id = ?`, [
          nextVerified,
          new Date().toISOString(),
          user.id,
        ]);
      }
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'user_updated', `Updated user #${user.id} (${name || user.name})`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/users/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const user = await dbGet(`SELECT id, name, role FROM users WHERE id = ?`, [Number(req.params.id)]);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      await dbRun(`DELETE FROM users WHERE id = ?`, [user.id]);
      await logActivity('admin', 'Administrator', 'user_deleted', `Deleted ${user.role} "${user.name}"`);
      res.json({ ok: true });
    })
  );

  // Admin: Direct Portal Session Access to test/use Farmer, Shop Owner, or Merchant features
  router.post(
    '/portal-session',
    requireAdmin,
    wrap(async (req, res) => {
      const { role, userId } = req.body || {};
      let targetUser = null;
      if (userId) {
        targetUser = await dbGet(
          `SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE id = ?`,
          [Number(userId)]
        );
      } else if (['farmer', 'shop_owner', 'merchant'].includes(role)) {
        targetUser = await dbGet(
          `SELECT id, role, name, phone, email, location_name, latitude, longitude, status, created_at FROM users WHERE role = ? AND status = 'active' ORDER BY id ASC LIMIT 1`,
          [role]
        );
      }
      if (!targetUser) {
        return res.status(404).json({ error: 'No active account found for the selected portal role.' });
      }
      const token = signToken({ userId: targetUser.id, role: targetUser.role, name: targetUser.name }, false);
      await logActivity('admin', 'Administrator', 'portal_accessed', `Accessed ${targetUser.role} portal as "${targetUser.name}"`);
      res.json({ token, user: targetUser });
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
      const b = req.body || {};
      const nextStatus = b.status ? (b.status === 'suspended' ? 'suspended' : 'active') : shop.status;
      const nextVerified = b.verified !== undefined ? (b.verified ? 1 : 0) : shop.verified;
      const nextDelivery = b.delivery_available !== undefined ? (b.delivery_available ? 1 : 0) : shop.delivery_available;
      await dbRun(
        `UPDATE shops
         SET shop_name = ?, contact_number = ?, whatsapp_number = ?, address = ?, city = ?, district = ?, pincode = ?,
             delivery_available = ?, delivery_notes = ?, status = ?, verified = ?, updated_at = ?
         WHERE id = ?`,
        [
          b.shop_name ? String(b.shop_name).trim() : shop.shop_name,
          b.contact_number ? String(b.contact_number).trim() : shop.contact_number,
          b.whatsapp_number !== undefined ? String(b.whatsapp_number || '').trim() : shop.whatsapp_number,
          b.address ? String(b.address).trim() : shop.address,
          b.city ? String(b.city).trim() : shop.city,
          b.district !== undefined ? String(b.district || '').trim() : shop.district,
          b.pincode !== undefined ? String(b.pincode || '').trim() : shop.pincode,
          nextDelivery,
          b.delivery_notes !== undefined ? String(b.delivery_notes || '').trim() : shop.delivery_notes,
          nextStatus,
          nextVerified,
          new Date().toISOString(),
          shop.id,
        ]
      );
      if (b.verified !== undefined) {
        await dbRun(`UPDATE users SET admin_verified = ? WHERE id = ?`, [nextVerified, shop.owner_id]);
      }
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'shop_moderated', `Updated "${b.shop_name || shop.shop_name}" (status=${nextStatus}, verified=${nextVerified})`);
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
        const result = await saveMediaFromDataUrl({ ...(req.body || {}), allowVideo: true });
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
      const rows = await dbAll(`
        SELECT p.*, s.shop_name, s.city
        FROM products p
        JOIN shops s ON s.id = p.shop_id
        ORDER BY p.id DESC
      `);
      const products = rows.map((p) => {
        const photos = safeJsonArray(p.photos_json);
        const productPhotos = photos.length > 0 ? photos : p.image_url ? [p.image_url] : [];
        return {
          ...p,
          image_url: p.image_url || productPhotos[0] || null,
          product_photos: productPhotos,
          video_url: p.video_url || null,
        };
      });
      res.json({ products });
    })
  );

  router.post(
    '/products',
    requireAdmin,
    wrap(async (req, res) => {
      const { shop_id, barcode, name, brand, category, net_weight, price, quantity, description, dosage, image_url, photos, video_url, is_published } = req.body || {};
      if (!shop_id || !name || !brand || !['fertilizers', 'pesticides', 'insecticides'].includes(category) || !net_weight) {
        return res.status(400).json({ error: 'Shop, product name, brand, category, and net weight are required.' });
      }
      const numPrice = Number(price);
      const numQty = Math.max(0, Math.floor(Number(quantity ?? 10)));
      if (!Number.isFinite(numPrice) || numPrice <= 0) {
        return res.status(400).json({ error: 'Valid product price is required.' });
      }
      const cleanPhotos = Array.isArray(photos) ? photos.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 6) : [];
      const cleanImg = image_url ? String(image_url).trim() : cleanPhotos[0] || null;
      if (cleanImg && !cleanPhotos.includes(cleanImg)) cleanPhotos.unshift(cleanImg);
      const now = new Date().toISOString();
      const id = await dbInsert(
        `INSERT INTO products (shop_id, barcode, name, brand, category, net_weight, price, quantity, description, dosage, image_url, photos_json, video_url, is_available, is_published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        [
          Number(shop_id),
          barcode ? String(barcode).trim() : null,
          String(name).trim(),
          String(brand).trim(),
          category,
          String(net_weight).trim(),
          numPrice,
          numQty,
          String(description || '').trim(),
          String(dosage || '').trim(),
          cleanImg,
          JSON.stringify(cleanPhotos.slice(0, 6)),
          video_url ? String(video_url).trim() : null,
          numQty > 0 ? 1 : 0,
          is_published !== false ? 1 : 0,
          now,
          now,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'product_added', `Added product "${name}" (${category})`);
      res.status(201).json({ id });
    })
  );

  router.put(
    '/products/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const prod = await dbGet(`SELECT * FROM products WHERE id = ?`, [Number(req.params.id)]);
      if (!prod) return res.status(404).json({ error: 'Product not found.' });
      const b = req.body || {};
      const nextQty = b.quantity !== undefined ? Math.max(0, Math.floor(Number(b.quantity))) : prod.quantity;
      const isAvail = b.is_available !== undefined ? (b.is_available ? 1 : 0) : prod.is_available;
      const isPub = b.is_published !== undefined ? (b.is_published ? 1 : 0) : prod.is_published;
      const nextCat = ['fertilizers', 'pesticides', 'insecticides'].includes(b.category) ? b.category : prod.category;
      const nextPrice = b.price !== undefined && Number(b.price) > 0 ? Number(b.price) : prod.price;

      const existingPhotos = safeJsonArray(prod.photos_json);
      let nextPhotos = existingPhotos;
      let nextImage = prod.image_url;
      if (b.photos !== undefined) {
        nextPhotos = Array.isArray(b.photos) ? b.photos.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 6) : [];
        nextImage = b.image_url !== undefined ? (b.image_url ? String(b.image_url).trim() : nextPhotos[0] || null) : nextPhotos[0] || null;
        if (nextImage && !nextPhotos.includes(nextImage)) nextPhotos = [nextImage, ...nextPhotos].slice(0, 6);
      } else if (b.image_url !== undefined) {
        nextImage = b.image_url ? String(b.image_url).trim() : null;
        if (nextImage) {
          nextPhotos = [nextImage, ...existingPhotos.filter((u) => u !== nextImage && u !== prod.image_url)].slice(0, 6);
        } else {
          nextPhotos = existingPhotos.filter((u) => u !== prod.image_url);
          nextImage = nextPhotos[0] || null;
        }
      }
      const nextVideo = b.video_url !== undefined ? (b.video_url ? String(b.video_url).trim() : null) : prod.video_url;

      await dbRun(
        `UPDATE products
         SET name = ?, brand = ?, category = ?, net_weight = ?, price = ?, quantity = ?, description = ?, dosage = ?,
             image_url = ?, photos_json = ?, video_url = ?, is_available = ?, is_published = ?, updated_at = ?
         WHERE id = ?`,
        [
          b.name ? String(b.name).trim() : prod.name,
          b.brand ? String(b.brand).trim() : prod.brand,
          nextCat,
          b.net_weight ? String(b.net_weight).trim() : prod.net_weight,
          nextPrice,
          nextQty,
          b.description !== undefined ? String(b.description || '').trim() : prod.description,
          b.dosage !== undefined ? String(b.dosage || '').trim() : prod.dosage,
          nextImage,
          JSON.stringify(nextPhotos),
          nextVideo,
          isAvail,
          isPub,
          new Date().toISOString(),
          prod.id,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'product_moderated', `Updated product "${b.name || prod.name}" (published=${isPub}, available=${isAvail})`);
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
    '/otp-settings',
    requireAdmin,
    wrap(async (_req, res) => {
      const [settings, verificationStatus] = await Promise.all([
        getMaskedOtpSettings(),
        getVerificationStatusAsync(),
      ]);
      res.json({ settings, verificationStatus });
    })
  );

  router.put(
    '/otp-settings',
    requireAdmin,
    wrap(async (req, res) => {
      const verificationStatus = await saveOtpSettings(req.body || {});
      const settings = await getMaskedOtpSettings();
      await logActivity('admin', 'Administrator', 'otp_settings_updated', `Updated OTP gateways (SMS=${verificationStatus.smsProvider || 'off'}, Email=${verificationStatus.emailOtpProvider || 'off'})`);
      res.json({ ok: true, settings, verificationStatus });
    })
  );

  router.post(
    '/otp-settings/test',
    requireAdmin,
    wrap(async (req, res) => {
      const { channel, target } = req.body || {};
      const cleanTarget = String(target || '').trim();
      if (!['email', 'phone'].includes(channel) || !cleanTarget) {
        return res.status(400).json({ error: 'Choose email or phone and enter a destination to test.' });
      }
      const testCode = String(crypto.randomInt(100000, 1000000));
      try {
        const result =
          channel === 'email'
            ? await sendEmailOtp({ email: cleanTarget.toLowerCase(), code: testCode, purpose: 'register' })
            : await sendMobileOtp({ phone: cleanTarget, code: testCode, purpose: 'register' });
        res.json({ ok: true, provider: result.provider, message: `Test 6-digit OTP sent via ${result.provider}!` });
      } catch (err) {
        res.status(err.status || 502).json({ error: err.message });
      }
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

  router.put(
    '/inquiries/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const inq = await dbGet(`SELECT * FROM inquiries WHERE id = ?`, [Number(req.params.id)]);
      if (!inq) return res.status(404).json({ error: 'Inquiry not found.' });
      const allowed = ['new', 'accepted', 'ready', 'delivered', 'unavailable', 'responded'];
      const status = allowed.includes(req.body?.status) ? req.body.status : inq.status;
      const ownerReply = req.body?.owner_reply !== undefined ? String(req.body.owner_reply || '').trim() : inq.owner_reply;
      const now = new Date().toISOString();
      await dbRun(
        `UPDATE inquiries SET status = ?, owner_reply = ?, responded_at = ?, updated_at = ? WHERE id = ?`,
        [status, ownerReply || null, now, now, inq.id]
      );
      await logActivity('admin', 'Administrator', 'inquiry_moderated', `Updated shop inquiry #${inq.id} status to ${status}`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/inquiries/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM inquiries WHERE id = ?`, [Number(req.params.id)]);
      res.json({ ok: true });
    })
  );

  // Admin: Crop Yields & Yield Offers Monitoring + Control
  router.get(
    '/yields',
    requireAdmin,
    wrap(async (_req, res) => {
      const [yieldRows, offerRows] = await Promise.all([
        dbAll(`
          SELECT cy.*, u.name AS farmer_name, u.phone AS farmer_phone
          FROM crop_yields cy
          JOIN users u ON u.id = cy.farmer_id
          ORDER BY cy.id DESC
        `),
        dbAll(`
          SELECT o.*, cy.crop_name, cy.variety_type, cy.unit, b.name AS buyer_name, b.phone AS buyer_phone, f.name AS farmer_name
          FROM yield_offers o
          JOIN crop_yields cy ON cy.id = o.yield_id
          JOIN users b ON b.id = o.buyer_id
          JOIN users f ON f.id = o.farmer_id
          ORDER BY o.id DESC
        `),
      ]);
      res.json({
        yields: yieldRows.map((y) => ({ ...y, photos: safeJsonArray(y.photos_json) })),
        offers: offerRows,
      });
    })
  );

  router.put(
    '/yields/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const item = await dbGet(`SELECT * FROM crop_yields WHERE id = ?`, [Number(req.params.id)]);
      if (!item) return res.status(404).json({ error: 'Crop yield not found.' });
      const b = req.body || {};
      const nextQty = b.quantity !== undefined ? Math.max(0, Number(b.quantity)) : Number(item.quantity);
      const nextAvail = b.is_available !== undefined ? (b.is_available ? 1 : 0) : item.is_available;
      const nextStatus = ['active', 'sold_out'].includes(b.status) ? b.status : nextAvail && nextQty > 0 ? 'active' : 'sold_out';
      await dbRun(
        `UPDATE crop_yields
         SET crop_name = ?, variety_type = ?, quantity = ?, unit = ?, price_per_unit = ?, quality_grade = ?,
             description = ?, photos_json = ?, video_url = ?, is_available = ?, status = ?, updated_at = ?
         WHERE id = ?`,
        [
          b.crop_name ? String(b.crop_name).trim() : item.crop_name,
          b.variety_type ? String(b.variety_type).trim() : item.variety_type,
          nextQty,
          b.unit ? String(b.unit).trim() : item.unit,
          b.price_per_unit !== undefined ? Math.max(0, Number(b.price_per_unit)) : item.price_per_unit,
          b.quality_grade !== undefined ? String(b.quality_grade || '').trim() : item.quality_grade,
          b.description !== undefined ? String(b.description || '').trim() : item.description,
          b.photos !== undefined ? JSON.stringify(Array.isArray(b.photos) ? b.photos : []) : item.photos_json,
          b.video_url !== undefined ? (b.video_url ? String(b.video_url).trim() : null) : item.video_url,
          nextAvail,
          nextStatus,
          new Date().toISOString(),
          item.id,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'yield_moderated', `Updated crop yield #${item.id} (${b.variety_type || item.variety_type})`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/yields/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM crop_yields WHERE id = ?`, [Number(req.params.id)]);
      await logActivity('admin', 'Administrator', 'yield_deleted', `Deleted crop yield #${req.params.id}`);
      res.json({ ok: true });
    })
  );

  router.put(
    '/yield-offers/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const off = await dbGet(`SELECT * FROM yield_offers WHERE id = ?`, [Number(req.params.id)]);
      if (!off) return res.status(404).json({ error: 'Yield offer not found.' });
      const allowed = ['new', 'accepted', 'ready', 'completed', 'declined', 'responded'];
      const status = allowed.includes(req.body?.status) ? req.body.status : off.status;
      const farmerReply = req.body?.farmer_reply !== undefined ? String(req.body.farmer_reply || '').trim() : off.farmer_reply;
      const now = new Date().toISOString();
      await dbRun(
        `UPDATE yield_offers SET status = ?, farmer_reply = ?, responded_at = ?, updated_at = ? WHERE id = ?`,
        [status, farmerReply || null, now, now, off.id]
      );
      await logActivity('admin', 'Administrator', 'yield_offer_moderated', `Updated yield offer #${off.id} to ${status}`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/yield-offers/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM yield_offers WHERE id = ?`, [Number(req.params.id)]);
      res.json({ ok: true });
    })
  );

  // Admin: Farming Equipment, Machinery, Pumps, Pipes & Livestock Control
  router.get(
    '/equipment',
    requireAdmin,
    wrap(async (_req, res) => {
      const [eqRows, inqRows] = await Promise.all([
        dbAll(`
          SELECT fe.*, u.name AS seller_name, u.phone AS seller_phone, u.role AS seller_role
          FROM farm_equipment fe
          JOIN users u ON u.id = fe.seller_id
          ORDER BY fe.id DESC
        `),
        dbAll(`
          SELECT ei.*, fe.title AS item_title, b.name AS buyer_name, b.phone AS buyer_phone, s.name AS seller_name
          FROM equipment_inquiries ei
          JOIN farm_equipment fe ON fe.id = ei.equipment_id
          JOIN users b ON b.id = ei.buyer_id
          JOIN users s ON s.id = ei.seller_id
          ORDER BY ei.id DESC
        `),
      ]);
      res.json({
        items: eqRows.map((it) => ({ ...it, photos: safeJsonArray(it.photos_json) })),
        inquiries: inqRows,
      });
    })
  );

  router.post(
    '/equipment',
    requireAdmin,
    wrap(async (req, res) => {
      const b = req.body || {};
      const seller = b.seller_id
        ? await dbGet(`SELECT id, phone, location_name, latitude, longitude FROM users WHERE id = ?`, [Number(b.seller_id)])
        : await dbGet(`SELECT id, phone, location_name, latitude, longitude FROM users WHERE status = 'active' ORDER BY id ASC LIMIT 1`);
      if (!seller) return res.status(400).json({ error: 'No active seller account found.' });
      if (!b.category || !b.title || !['first_hand', 'second_hand'].includes(b.condition)) {
        return res.status(400).json({ error: 'Category, title, and condition are required.' });
      }
      const numPrice = Number(b.price);
      if (!Number.isFinite(numPrice) || numPrice <= 0) {
        return res.status(400).json({ error: 'Valid price is required.' });
      }
      const now = new Date().toISOString();
      const id = await dbInsert(
        `INSERT INTO farm_equipment (
           seller_id, category, sub_type, title, brand_or_breed, condition, price, negotiable,
           quantity, description, photos_json, video_url, location_name, latitude, longitude,
           contact_number, delivery_available, is_available, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?) RETURNING id`,
        [
          seller.id,
          String(b.category).trim().toLowerCase(),
          String(b.sub_type || '').trim(),
          String(b.title).trim(),
          String(b.brand_or_breed || '').trim(),
          b.condition,
          numPrice,
          b.negotiable === false ? 0 : 1,
          Math.max(1, Math.floor(Number(b.quantity || 1))),
          String(b.description || '').trim(),
          JSON.stringify(Array.isArray(b.photos) ? b.photos : []),
          b.video_url ? String(b.video_url).trim() : null,
          b.location_name ? String(b.location_name).trim() : seller.location_name || 'Guntur Region',
          seller.latitude ?? 16.4307,
          seller.longitude ?? 80.5683,
          b.contact_number ? String(b.contact_number).trim() : seller.phone,
          b.delivery_available ? 1 : 0,
          now,
          now,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'equipment_added', `Added ${b.condition} equipment "${b.title}"`);
      res.status(201).json({ id });
    })
  );

  router.put(
    '/equipment/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const item = await dbGet(`SELECT * FROM farm_equipment WHERE id = ?`, [Number(req.params.id)]);
      if (!item) return res.status(404).json({ error: 'Equipment listing not found.' });
      const b = req.body || {};
      const nextCond = ['first_hand', 'second_hand'].includes(b.condition) ? b.condition : item.condition;
      const nextQty = b.quantity !== undefined ? Math.max(0, Math.floor(Number(b.quantity))) : item.quantity;
      const nextAvail = b.is_available !== undefined ? (b.is_available ? 1 : 0) : item.is_available;
      await dbRun(
        `UPDATE farm_equipment
         SET category = ?, sub_type = ?, title = ?, brand_or_breed = ?, condition = ?, price = ?,
             quantity = ?, negotiable = ?, description = ?, photos_json = ?, video_url = ?, is_available = ?, updated_at = ?
         WHERE id = ?`,
        [
          b.category ? String(b.category).trim().toLowerCase() : item.category,
          b.sub_type !== undefined ? String(b.sub_type || '').trim() : item.sub_type,
          b.title ? String(b.title).trim() : item.title,
          b.brand_or_breed !== undefined ? String(b.brand_or_breed || '').trim() : item.brand_or_breed,
          nextCond,
          b.price !== undefined && Number(b.price) > 0 ? Number(b.price) : item.price,
          nextQty,
          b.negotiable !== undefined ? (b.negotiable ? 1 : 0) : item.negotiable,
          b.description !== undefined ? String(b.description || '').trim() : item.description,
          b.photos !== undefined ? JSON.stringify(Array.isArray(b.photos) ? b.photos : []) : item.photos_json,
          b.video_url !== undefined ? (b.video_url ? String(b.video_url).trim() : null) : item.video_url,
          nextAvail,
          new Date().toISOString(),
          item.id,
        ]
      );
      await bumpAppUpdatedAt();
      await logActivity('admin', 'Administrator', 'equipment_moderated', `Updated equipment #${item.id} (${b.title || item.title})`);
      res.json({ ok: true });
    })
  );

  router.delete(
    '/equipment/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM farm_equipment WHERE id = ?`, [Number(req.params.id)]);
      await logActivity('admin', 'Administrator', 'equipment_deleted', `Deleted equipment #${req.params.id}`);
      res.json({ ok: true });
    })
  );

  router.put(
    '/equipment-inquiries/:id',
    requireAdmin,
    wrap(async (req, res) => {
      const inq = await dbGet(`SELECT * FROM equipment_inquiries WHERE id = ?`, [Number(req.params.id)]);
      if (!inq) return res.status(404).json({ error: 'Inquiry not found.' });
      const allowed = ['new', 'accepted', 'ready', 'completed', 'unavailable', 'responded'];
      const status = allowed.includes(req.body?.status) ? req.body.status : inq.status;
      const sellerReply = req.body?.seller_reply !== undefined ? String(req.body.seller_reply || '').trim() : inq.seller_reply;
      const now = new Date().toISOString();
      await dbRun(
        `UPDATE equipment_inquiries SET status = ?, seller_reply = ?, responded_at = ?, updated_at = ? WHERE id = ?`,
        [status, sellerReply || null, now, now, inq.id]
      );
      res.json({ ok: true });
    })
  );

  router.delete(
    '/equipment-inquiries/:id',
    requireAdmin,
    wrap(async (req, res) => {
      await dbRun(`DELETE FROM equipment_inquiries WHERE id = ?`, [Number(req.params.id)]);
      res.json({ ok: true });
    })
  );

  router.get(
    '/otp-settings',
    requireAdmin,
    wrap(async (_req, res) => {
      const [settings, verificationStatus] = await Promise.all([
        getMaskedOtpSettings(),
        getVerificationStatusAsync(),
      ]);
      res.json({ settings, verificationStatus });
    })
  );

  router.put(
    '/otp-settings',
    requireAdmin,
    wrap(async (req, res) => {
      const verificationStatus = await saveOtpSettings(req.body || {});
      const settings = await getMaskedOtpSettings();
      await logActivity('admin', 'Administrator', 'otp_settings_updated', `Updated OTP gateways (SMS=${verificationStatus.smsProvider || 'off'}, Email=${verificationStatus.emailOtpProvider || 'off'})`);
      res.json({ ok: true, settings, verificationStatus });
    })
  );

  router.post(
    '/otp-settings/test',
    requireAdmin,
    wrap(async (req, res) => {
      const { channel, target } = req.body || {};
      const cleanTarget = String(target || '').trim();
      if (!['email', 'phone'].includes(channel) || !cleanTarget) {
        return res.status(400).json({ error: 'Choose email or phone and enter a destination to test.' });
      }
      const testCode = String(crypto.randomInt(100000, 1000000));
      try {
        const result =
          channel === 'email'
            ? await sendEmailOtp({ email: cleanTarget.toLowerCase(), code: testCode, purpose: 'register' })
            : await sendMobileOtp({ phone: cleanTarget, code: testCode, purpose: 'register' });
        res.json({ ok: true, provider: result.provider, message: `Test 6-digit OTP sent via ${result.provider}!` });
      } catch (err) {
        res.status(err.status || 502).json({ error: err.message });
      }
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
    '/otp-settings',
    requireAdmin,
    wrap(async (_req, res) => {
      const [settings, verificationStatus] = await Promise.all([
        getMaskedOtpSettings(),
        getVerificationStatusAsync(),
      ]);
      res.json({ settings, verificationStatus });
    })
  );

  router.put(
    '/otp-settings',
    requireAdmin,
    wrap(async (req, res) => {
      const verificationStatus = await saveOtpSettings(req.body || {});
      const settings = await getMaskedOtpSettings();
      await logActivity('admin', 'Administrator', 'otp_settings_updated', `Updated OTP gateways (SMS=${verificationStatus.smsProvider || 'off'}, Email=${verificationStatus.emailOtpProvider || 'off'})`);
      res.json({ ok: true, settings, verificationStatus });
    })
  );

  router.post(
    '/otp-settings/test',
    requireAdmin,
    wrap(async (req, res) => {
      const { channel, target } = req.body || {};
      const cleanTarget = String(target || '').trim();
      if (!['email', 'phone'].includes(channel) || !cleanTarget) {
        return res.status(400).json({ error: 'Choose email or phone and enter a destination to test.' });
      }
      const testCode = String(crypto.randomInt(100000, 1000000));
      try {
        const result =
          channel === 'email'
            ? await sendEmailOtp({ email: cleanTarget.toLowerCase(), code: testCode, purpose: 'register' })
            : await sendMobileOtp({ phone: cleanTarget, code: testCode, purpose: 'register' });
        res.json({ ok: true, provider: result.provider, message: `Test 6-digit OTP sent via ${result.provider}!` });
      } catch (err) {
        res.status(err.status || 502).json({ error: err.message });
      }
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
