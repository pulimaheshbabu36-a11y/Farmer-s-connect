import { dbAll, dbGet, dbInsert, dbRun, logActivity } from './db.js';
import { saveMediaFromDataUrl } from './image-store.js';
import { bumpAppUpdatedAt, createNotification } from './notifications.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function safeJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mountMarketplaceRoutes(app, { requireUser, haversineKm }) {
  // Media upload for Farmer yield photos/videos, Buyer/Shop equipment photos/videos
  app.post(
    '/api/media/upload',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      try {
        const result = await saveMediaFromDataUrl({ ...(req.body || {}), allowVideo: true });
        res.json(result);
      } catch (err) {
        res.status(err.status || 400).json({ error: err.message });
      }
    })
  );

  // ============================================================================
  // 1. CROP YIELD MARKETPLACE (Farmers sell directly to Buyers / Merchants)
  // ============================================================================

  app.get(
    '/api/yields',
    requireUser(['farmer', 'merchant', 'shop_owner']),
    wrap(async (req, res) => {
      const category = req.query.crop_category ? String(req.query.crop_category).toLowerCase() : '';
      const variety = req.query.variety ? String(req.query.variety).trim().toLowerCase() : '';
      const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
      const mineOnly = req.query.mine === 'true';
      const availableOnly = req.query.availableOnly === 'true';
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;

      let sql = `
        SELECT cy.*, u.name AS farmer_name, u.phone AS farmer_account_phone
        FROM crop_yields cy
        JOIN users u ON u.id = cy.farmer_id
        WHERE u.status = 'active'
      `;
      const params = [];
      if (mineOnly) {
        sql += ` AND cy.farmer_id = ?`;
        params.push(req.user.id);
      }
      if (category) {
        sql += ` AND LOWER(cy.crop_category) = ?`;
        params.push(category);
      }
      if (availableOnly) {
        sql += ` AND cy.is_available = 1 AND cy.quantity > 0`;
      }
      sql += ` ORDER BY cy.updated_at DESC, cy.id DESC`;

      const rows = await dbAll(sql, params);
      const enriched = rows
        .filter((r) => {
          if (variety && !r.variety_type.toLowerCase().includes(variety)) return false;
          if (!search) return true;
          return (
            r.crop_name.toLowerCase().includes(search) ||
            r.variety_type.toLowerCase().includes(search) ||
            (r.quality_grade || '').toLowerCase().includes(search) ||
            (r.description || '').toLowerCase().includes(search) ||
            (r.location_name || '').toLowerCase().includes(search) ||
            r.farmer_name.toLowerCase().includes(search)
          );
        })
        .map((r) => ({
          ...r,
          photos: safeJsonArray(r.photos_json),
          distance_km: haversineKm(lat, lng, Number(r.latitude), Number(r.longitude)),
        }));

      if (!mineOnly) {
        enriched.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
      }

      res.json({ yields: enriched });
    })
  );

  app.post(
    '/api/yields',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const {
        crop_category,
        crop_name,
        variety_type,
        quantity,
        unit,
        price_per_unit,
        quality_grade,
        harvest_date,
        description,
        photos,
        video_url,
        location_name,
        latitude,
        longitude,
        contact_number,
        delivery_available,
      } = req.body || {};

      if (!crop_category || !crop_name || !variety_type) {
        return res.status(400).json({ error: 'Crop category, crop name, and specific variety are required.' });
      }
      const numQty = Number(quantity);
      const numPrice = Number(price_per_unit || 0);
      if (!Number.isFinite(numQty) || numQty <= 0) {
        return res.status(400).json({ error: 'Please enter available stock quantity greater than 0.' });
      }

      const now = new Date().toISOString();
      const lat = Number.isFinite(Number(latitude)) ? Number(latitude) : (req.user.latitude ?? 16.4307);
      const lng = Number.isFinite(Number(longitude)) ? Number(longitude) : (req.user.longitude ?? 80.5683);
      const phone = contact_number ? String(contact_number).trim() : req.user.phone;
      const loc = location_name ? String(location_name).trim() : (req.user.location_name || 'Guntur Region');

      const id = await dbInsert(
        `INSERT INTO crop_yields (
           farmer_id, crop_category, crop_name, variety_type, quantity, unit, price_per_unit,
           quality_grade, harvest_date, description, photos_json, video_url,
           location_name, latitude, longitude, contact_number, delivery_available,
           is_available, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active', ?, ?) RETURNING id`,
        [
          req.user.id,
          String(crop_category).trim().toLowerCase(),
          String(crop_name).trim(),
          String(variety_type).trim(),
          numQty,
          unit ? String(unit).trim() : 'Quintals',
          Number.isFinite(numPrice) && numPrice >= 0 ? numPrice : 0,
          quality_grade ? String(quality_grade).trim() : '',
          harvest_date ? String(harvest_date).trim() : '',
          description ? String(description).trim() : '',
          JSON.stringify(Array.isArray(photos) ? photos : []),
          video_url ? String(video_url).trim() : null,
          loc,
          lat,
          lng,
          phone,
          delivery_available ? 1 : 0,
          now,
          now,
        ]
      );

      const created = await dbGet(
        `SELECT cy.*, u.name AS farmer_name FROM crop_yields cy JOIN users u ON u.id = cy.farmer_id WHERE cy.id = ?`,
        [id]
      );

      await bumpAppUpdatedAt();
      await createNotification({
        recipientRole: 'merchant',
        recipientUserId: null,
        eventType: 'crop_yield_listed',
        title: `New Yield: ${created.variety_type} (${created.quantity} ${created.unit})`,
        message: `${req.user.name} listed ${created.crop_name} — ${created.variety_type} at ₹${created.price_per_unit}/${created.unit} in ${loc}.`,
        linkTab: 'yields',
        referenceId: id,
      });
      await createNotification({
        recipientRole: 'admin',
        recipientUserId: null,
        eventType: 'crop_yield_listed',
        title: `Farmer Yield Listed: ${created.variety_type}`,
        message: `${req.user.name} posted ${created.quantity} ${created.unit} of ${created.crop_name} (${created.variety_type}).`,
        linkTab: 'overview',
        referenceId: id,
      });
      await logActivity('farmer', req.user.name, 'yield_listed', `Listed ${created.quantity} ${created.unit} of ${created.variety_type} (${created.crop_name})`);

      res.status(201).json({ yieldItem: { ...created, photos: safeJsonArray(created.photos_json) } });
    })
  );

  app.put(
    '/api/yields/:id',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const existing = await dbGet(`SELECT * FROM crop_yields WHERE id = ? AND farmer_id = ?`, [
        Number(req.params.id),
        req.user.id,
      ]);
      if (!existing) return res.status(404).json({ error: 'Yield listing not found.' });

      const {
        quantity,
        price_per_unit,
        quality_grade,
        description,
        photos,
        video_url,
        delivery_available,
        is_available,
      } = req.body || {};

      const nextQty = quantity !== undefined ? Math.max(0, Number(quantity)) : Number(existing.quantity);
      const nextAvail = is_available !== undefined ? (is_available ? 1 : 0) : (nextQty > 0 ? 1 : 0);
      const nextStatus = nextAvail === 1 && nextQty > 0 ? 'active' : 'sold_out';
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE crop_yields
         SET quantity = ?, price_per_unit = ?, quality_grade = ?, description = ?,
             photos_json = ?, video_url = ?, delivery_available = ?, is_available = ?, status = ?, updated_at = ?
         WHERE id = ? AND farmer_id = ?`,
        [
          nextQty,
          price_per_unit !== undefined ? Math.max(0, Number(price_per_unit)) : existing.price_per_unit,
          quality_grade !== undefined ? String(quality_grade || '').trim() : existing.quality_grade,
          description !== undefined ? String(description || '').trim() : existing.description,
          photos !== undefined ? JSON.stringify(Array.isArray(photos) ? photos : []) : existing.photos_json,
          video_url !== undefined ? (video_url ? String(video_url).trim() : null) : existing.video_url,
          delivery_available !== undefined ? (delivery_available ? 1 : 0) : existing.delivery_available,
          nextAvail,
          nextStatus,
          now,
          existing.id,
          req.user.id,
        ]
      );

      const updated = await dbGet(
        `SELECT cy.*, u.name AS farmer_name FROM crop_yields cy JOIN users u ON u.id = cy.farmer_id WHERE cy.id = ?`,
        [existing.id]
      );
      res.json({ yieldItem: { ...updated, photos: safeJsonArray(updated.photos_json) } });
    })
  );

  app.delete(
    '/api/yields/:id',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const info = await dbRun(`DELETE FROM crop_yields WHERE id = ? AND farmer_id = ?`, [
        Number(req.params.id),
        req.user.id,
      ]);
      if (info.changes === 0) return res.status(404).json({ error: 'Yield listing not found.' });
      res.json({ deleted: true });
    })
  );

  // Buyer / Merchant sends purchase offer on a Farmer's crop yield
  app.post(
    '/api/yields/:id/offers',
    requireUser(['merchant', 'shop_owner', 'farmer']),
    wrap(async (req, res) => {
      const yItem = await dbGet(
        `SELECT cy.*, u.name AS farmer_name FROM crop_yields cy JOIN users u ON u.id = cy.farmer_id WHERE cy.id = ?`,
        [Number(req.params.id)]
      );
      if (!yItem) return res.status(404).json({ error: 'Crop yield listing not found.' });
      if (yItem.farmer_id === req.user.id) {
        return res.status(400).json({ error: 'You cannot place a buy offer on your own crop yield.' });
      }

      const { requested_quantity, offered_price, needs_transport, message } = req.body || {};
      const reqQty = Math.max(0.1, Number(requested_quantity || yItem.quantity || 1));
      const offerPrice = offered_price !== undefined && offered_price !== '' ? Number(offered_price) : yItem.price_per_unit;
      const cleanMsg = message
        ? String(message).trim()
        : `Interested in buying ${reqQty} ${yItem.unit} of ${yItem.variety_type}`;
      const now = new Date().toISOString();

      const offerId = await dbInsert(
        `INSERT INTO yield_offers (
           yield_id, farmer_id, buyer_id, requested_quantity, offered_price, needs_transport, message, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?) RETURNING id`,
        [
          yItem.id,
          yItem.farmer_id,
          req.user.id,
          reqQty,
          Number.isFinite(offerPrice) ? offerPrice : yItem.price_per_unit,
          needs_transport ? 1 : 0,
          cleanMsg,
          now,
          now,
        ]
      );

      await createNotification({
        recipientRole: 'farmer',
        recipientUserId: yItem.farmer_id,
        eventType: 'crop_yield_offer',
        title: `Buyer Offer from ${req.user.name}: ${yItem.variety_type}`,
        message: `${req.user.name} offered ₹${offerPrice}/${yItem.unit} for ${reqQty} ${yItem.unit}: "${cleanMsg}"`,
        linkTab: 'sell_yield',
        referenceId: offerId,
      });
      await createNotification({
        recipientRole: 'admin',
        recipientUserId: null,
        eventType: 'crop_yield_offer',
        title: `Yield Offer: ${req.user.name} → ${yItem.farmer_name}`,
        message: `Offer for ${reqQty} ${yItem.unit} of ${yItem.variety_type} at ₹${offerPrice}/${yItem.unit}.`,
        linkTab: 'overview',
        referenceId: offerId,
      });
      await logActivity(req.user.role, req.user.name, 'yield_offer_sent', `Sent buy offer on ${yItem.variety_type} (#${yItem.id})`);

      const offer = await dbGet(
        `SELECT o.*, cy.crop_name, cy.variety_type, cy.unit, cy.price_per_unit AS asking_price,
                b.name AS buyer_name, b.phone AS buyer_phone, b.location_name AS buyer_location,
                b.admin_verified AS buyer_admin_verified, b.email_verified AS buyer_email_verified, b.phone_verified AS buyer_phone_verified,
                f.name AS farmer_name, f.phone AS farmer_phone
         FROM yield_offers o
         JOIN crop_yields cy ON cy.id = o.yield_id
         JOIN users b ON b.id = o.buyer_id
         JOIN users f ON f.id = o.farmer_id
         WHERE o.id = ?`,
        [offerId]
      );
      res.status(201).json({ id: offerId, offer });
    })
  );

  app.get(
    '/api/yields/offers/my',
    requireUser(['farmer', 'merchant', 'shop_owner']),
    wrap(async (req, res) => {
      const col = req.user.role === 'farmer' ? 'o.farmer_id' : 'o.buyer_id';
      const offers = await dbAll(
        `SELECT o.*, cy.crop_name, cy.crop_category, cy.variety_type, cy.unit, cy.price_per_unit AS asking_price, cy.photos_json,
                b.name AS buyer_name, b.phone AS buyer_phone, b.location_name AS buyer_location, b.role AS buyer_role,
                b.admin_verified AS buyer_admin_verified, b.email_verified AS buyer_email_verified, b.phone_verified AS buyer_phone_verified,
                f.name AS farmer_name, f.phone AS farmer_phone, f.location_name AS farmer_location
         FROM yield_offers o
         JOIN crop_yields cy ON cy.id = o.yield_id
         JOIN users b ON b.id = o.buyer_id
         JOIN users f ON f.id = o.farmer_id
         WHERE ${col} = ?
         ORDER BY COALESCE(o.updated_at, o.created_at) DESC, o.id DESC`,
        [req.user.id]
      );
      res.json({
        offers: offers.map((o) => ({ ...o, photos: safeJsonArray(o.photos_json) })),
      });
    })
  );

  app.put(
    '/api/yields/offers/:offerId',
    requireUser(['farmer']),
    wrap(async (req, res) => {
      const existing = await dbGet(
        `SELECT o.*, cy.variety_type, cy.crop_name, cy.unit, cy.quantity AS current_stock, b.role AS buyer_role
         FROM yield_offers o
         JOIN crop_yields cy ON cy.id = o.yield_id
         JOIN users b ON b.id = o.buyer_id
         WHERE o.id = ? AND o.farmer_id = ?`,
        [Number(req.params.offerId), req.user.id]
      );
      if (!existing) return res.status(404).json({ error: 'Offer not found.' });

      const allowed = ['new', 'accepted', 'ready', 'completed', 'declined', 'responded'];
      const nextStatus = allowed.includes(req.body?.status) ? req.body.status : 'responded';
      const reply = req.body?.farmer_reply !== undefined ? String(req.body.farmer_reply || '').trim() : existing.farmer_reply;
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE yield_offers SET status = ?, farmer_reply = ?, responded_at = ?, updated_at = ? WHERE id = ?`,
        [nextStatus, reply || null, now, now, existing.id]
      );

      // If marked completed and deductStock is passed, reduce available yield stock safely
      if (req.body?.deductStock && nextStatus === 'completed') {
        const remain = Math.max(0, Number(existing.current_stock) - Number(existing.requested_quantity));
        await dbRun(
          `UPDATE crop_yields SET quantity = ?, is_available = ?, status = ?, updated_at = ? WHERE id = ?`,
          [remain, remain > 0 ? 1 : 0, remain > 0 ? 'active' : 'sold_out', now, existing.yield_id]
        );
      }

      const labelMap = {
        accepted: 'Offer Accepted by Farmer',
        ready: 'Yield Ready for Pickup',
        completed: 'Sale Completed',
        declined: 'Offer Declined',
        responded: 'Farmer Replied',
      };
      const titleLabel = labelMap[nextStatus] || 'Farmer Response';
      await createNotification({
        recipientRole: existing.buyer_role || 'merchant',
        recipientUserId: existing.buyer_id,
        eventType: 'farmer_yield_reply',
        title: `${titleLabel}: ${existing.variety_type}`,
        message: reply
          ? `${req.user.name} (${existing.crop_name}): "${reply}"`
          : `${req.user.name} updated your offer on ${existing.variety_type} to ${titleLabel}.`,
        linkTab: 'my_offers',
        referenceId: existing.id,
      });

      const updated = await dbGet(
        `SELECT o.*, cy.crop_name, cy.crop_category, cy.variety_type, cy.unit, cy.price_per_unit AS asking_price,
                b.name AS buyer_name, b.phone AS buyer_phone, b.location_name AS buyer_location,
                f.name AS farmer_name, f.phone AS farmer_phone
         FROM yield_offers o
         JOIN crop_yields cy ON cy.id = o.yield_id
         JOIN users b ON b.id = o.buyer_id
         JOIN users f ON f.id = o.farmer_id
         WHERE o.id = ?`,
        [existing.id]
      );
      res.json({ ok: true, offer: updated });
    })
  );

  // ============================================================================
  // 2. FARMING EQUIPMENT, GADGETS, PUMPS, PIPES & LIVESTOCK (1st & 2nd Hand)
  // ============================================================================

  app.get(
    '/api/equipment',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const category = req.query.category ? String(req.query.category).toLowerCase() : '';
      const condition = req.query.condition ? String(req.query.condition).toLowerCase() : '';
      const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';
      const mineOnly = req.query.mine === 'true';
      const lat = req.query.lat ? Number(req.query.lat) : req.user.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : req.user.longitude;

      let sql = `
        SELECT fe.*, u.name AS seller_name, u.role AS seller_role,
               u.admin_verified AS seller_admin_verified, u.email_verified AS seller_email_verified, u.phone_verified AS seller_phone_verified
        FROM farm_equipment fe
        JOIN users u ON u.id = fe.seller_id
        WHERE u.status = 'active'
      `;
      const params = [];
      if (mineOnly) {
        sql += ` AND fe.seller_id = ?`;
        params.push(req.user.id);
      }
      if (category) {
        sql += ` AND LOWER(fe.category) = ?`;
        params.push(category);
      }
      if (['first_hand', 'second_hand'].includes(condition)) {
        sql += ` AND fe.condition = ?`;
        params.push(condition);
      }
      sql += ` ORDER BY fe.updated_at DESC, fe.id DESC`;

      const rows = await dbAll(sql, params);
      const enriched = rows
        .filter((r) => {
          if (!search) return true;
          return (
            r.title.toLowerCase().includes(search) ||
            (r.sub_type || '').toLowerCase().includes(search) ||
            (r.brand_or_breed || '').toLowerCase().includes(search) ||
            (r.description || '').toLowerCase().includes(search) ||
            (r.location_name || '').toLowerCase().includes(search) ||
            r.seller_name.toLowerCase().includes(search)
          );
        })
        .map((r) => ({
          ...r,
          photos: safeJsonArray(r.photos_json),
          distance_km: haversineKm(lat, lng, Number(r.latitude), Number(r.longitude)),
        }));

      if (!mineOnly) {
        enriched.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
      }

      res.json({ items: enriched });
    })
  );

  app.post(
    '/api/equipment',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const {
        category,
        sub_type,
        title,
        brand_or_breed,
        condition,
        price,
        negotiable,
        quantity,
        description,
        photos,
        video_url,
        location_name,
        latitude,
        longitude,
        contact_number,
        delivery_available,
      } = req.body || {};

      if (!category || !title || !['first_hand', 'second_hand'].includes(condition)) {
        return res.status(400).json({ error: 'Category, item title, and condition (First-Hand or Second-Hand) are required.' });
      }
      const numPrice = Number(price);
      if (!Number.isFinite(numPrice) || numPrice <= 0) {
        return res.status(400).json({ error: 'Please enter a valid selling price.' });
      }

      const now = new Date().toISOString();
      const qty = Math.max(1, Math.floor(Number(quantity || 1)));
      const lat = Number.isFinite(Number(latitude)) ? Number(latitude) : (req.user.latitude ?? 16.4307);
      const lng = Number.isFinite(Number(longitude)) ? Number(longitude) : (req.user.longitude ?? 80.5683);
      const loc = location_name ? String(location_name).trim() : (req.user.location_name || 'Guntur Region');
      const phone = contact_number ? String(contact_number).trim() : req.user.phone;

      const id = await dbInsert(
        `INSERT INTO farm_equipment (
           seller_id, category, sub_type, title, brand_or_breed, condition, price, negotiable,
           quantity, description, photos_json, video_url, location_name, latitude, longitude,
           contact_number, delivery_available, is_available, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?) RETURNING id`,
        [
          req.user.id,
          String(category).trim().toLowerCase(),
          sub_type ? String(sub_type).trim() : '',
          String(title).trim(),
          brand_or_breed ? String(brand_or_breed).trim() : '',
          condition,
          numPrice,
          negotiable === false ? 0 : 1,
          qty,
          description ? String(description).trim() : '',
          JSON.stringify(Array.isArray(photos) ? photos : []),
          video_url ? String(video_url).trim() : null,
          loc,
          lat,
          lng,
          phone,
          delivery_available ? 1 : 0,
          now,
          now,
        ]
      );

      const created = await dbGet(
        `SELECT fe.*, u.name AS seller_name, u.role AS seller_role FROM farm_equipment fe JOIN users u ON u.id = fe.seller_id WHERE fe.id = ?`,
        [id]
      );

      await bumpAppUpdatedAt();
      await createNotification({
        recipientRole: 'farmer',
        recipientUserId: null,
        eventType: 'equipment_listed',
        title: `${condition === 'first_hand' ? 'New' : 'Second-Hand'}: ${created.title}`,
        message: `${req.user.name} listed ${created.title} at ₹${numPrice.toLocaleString('en-IN')} in ${loc}.`,
        linkTab: 'equipment',
        referenceId: id,
      });
      await logActivity(req.user.role, req.user.name, 'equipment_listed', `Listed ${condition} ${created.title} (₹${numPrice})`);

      res.status(201).json({ item: { ...created, photos: safeJsonArray(created.photos_json) } });
    })
  );

  app.put(
    '/api/equipment/:id',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const existing = await dbGet(`SELECT * FROM farm_equipment WHERE id = ? AND seller_id = ?`, [
        Number(req.params.id),
        req.user.id,
      ]);
      if (!existing) return res.status(404).json({ error: 'Listing not found.' });

      const { price, quantity, is_available, description } = req.body || {};
      const nextQty = quantity !== undefined ? Math.max(0, Math.floor(Number(quantity))) : existing.quantity;
      const nextAvail = is_available !== undefined ? (is_available ? 1 : 0) : (nextQty > 0 ? 1 : 0);

      await dbRun(
        `UPDATE farm_equipment SET price = ?, quantity = ?, is_available = ?, description = ?, updated_at = ? WHERE id = ? AND seller_id = ?`,
        [
          price !== undefined && Number(price) > 0 ? Number(price) : existing.price,
          nextQty,
          nextAvail,
          description !== undefined ? String(description || '').trim() : existing.description,
          new Date().toISOString(),
          existing.id,
          req.user.id,
        ]
      );
      const updated = await dbGet(
        `SELECT fe.*, u.name AS seller_name, u.role AS seller_role FROM farm_equipment fe JOIN users u ON u.id = fe.seller_id WHERE fe.id = ?`,
        [existing.id]
      );
      res.json({ item: { ...updated, photos: safeJsonArray(updated.photos_json) } });
    })
  );

  app.delete(
    '/api/equipment/:id',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const info = await dbRun(`DELETE FROM farm_equipment WHERE id = ? AND seller_id = ?`, [
        Number(req.params.id),
        req.user.id,
      ]);
      if (info.changes === 0) return res.status(404).json({ error: 'Listing not found.' });
      res.json({ deleted: true });
    })
  );

  app.post(
    '/api/equipment/:id/inquire',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const item = await dbGet(
        `SELECT fe.*, u.role AS seller_role, u.name AS seller_name FROM farm_equipment fe JOIN users u ON u.id = fe.seller_id WHERE fe.id = ?`,
        [Number(req.params.id)]
      );
      if (!item) return res.status(404).json({ error: 'Equipment / livestock listing not found.' });
      if (item.seller_id === req.user.id) {
        return res.status(400).json({ error: 'You cannot send a buy request on your own listing.' });
      }

      const { requested_quantity, offered_price, message } = req.body || {};
      const qty = Math.max(1, Math.floor(Number(requested_quantity || 1)));
      const offer = offered_price !== undefined && offered_price !== '' ? Number(offered_price) : item.price;
      const cleanMsg = message ? String(message).trim() : `Interested in buying ${qty} × ${item.title}`;
      const now = new Date().toISOString();

      const id = await dbInsert(
        `INSERT INTO equipment_inquiries (equipment_id, seller_id, buyer_id, requested_quantity, offered_price, message, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?) RETURNING id`,
        [item.id, item.seller_id, req.user.id, qty, Number.isFinite(offer) ? offer : item.price, cleanMsg, now, now]
      );

      await createNotification({
        recipientRole: item.seller_role || 'farmer',
        recipientUserId: item.seller_id,
        eventType: 'equipment_inquiry',
        title: `Buy Request from ${req.user.name}: ${item.title}`,
        message: `${req.user.name} wants ${qty} × ${item.title} (Offer ₹${offer}): "${cleanMsg}"`,
        linkTab: 'equipment',
        referenceId: id,
      });
      await logActivity(req.user.role, req.user.name, 'equipment_inquiry', `Sent buy request for ${item.title}`);

      const inquiry = await dbGet(
        `SELECT ei.*, fe.title AS item_title, fe.condition AS item_condition, fe.price AS asking_price,
                b.name AS buyer_name, b.phone AS buyer_phone, s.name AS seller_name, s.phone AS seller_phone
         FROM equipment_inquiries ei
         JOIN farm_equipment fe ON fe.id = ei.equipment_id
         JOIN users b ON b.id = ei.buyer_id
         JOIN users s ON s.id = ei.seller_id
         WHERE ei.id = ?`,
        [id]
      );
      res.status(201).json({ id, inquiry });
    })
  );

  app.get(
    '/api/equipment/inquiries/my',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const [incoming, outgoing] = await Promise.all([
        dbAll(
          `SELECT ei.*, fe.title AS item_title, fe.condition AS item_condition, fe.price AS asking_price,
                  b.name AS buyer_name, b.phone AS buyer_phone, b.location_name AS buyer_location
           FROM equipment_inquiries ei
           JOIN farm_equipment fe ON fe.id = ei.equipment_id
           JOIN users b ON b.id = ei.buyer_id
           WHERE ei.seller_id = ?
           ORDER BY COALESCE(ei.updated_at, ei.created_at) DESC, ei.id DESC`,
          [req.user.id]
        ),
        dbAll(
          `SELECT ei.*, fe.title AS item_title, fe.condition AS item_condition, fe.price AS asking_price,
                  s.name AS seller_name, s.phone AS seller_phone, s.location_name AS seller_location
           FROM equipment_inquiries ei
           JOIN farm_equipment fe ON fe.id = ei.equipment_id
           JOIN users s ON s.id = ei.seller_id
           WHERE ei.buyer_id = ?
           ORDER BY COALESCE(ei.updated_at, ei.created_at) DESC, ei.id DESC`,
          [req.user.id]
        ),
      ]);
      res.json({ incoming, outgoing });
    })
  );

  app.put(
    '/api/equipment/inquiries/:inqId',
    requireUser(['farmer', 'shop_owner', 'merchant']),
    wrap(async (req, res) => {
      const existing = await dbGet(
        `SELECT ei.*, fe.title AS item_title, b.role AS buyer_role
         FROM equipment_inquiries ei
         JOIN farm_equipment fe ON fe.id = ei.equipment_id
         JOIN users b ON b.id = ei.buyer_id
         WHERE ei.id = ? AND ei.seller_id = ?`,
        [Number(req.params.inqId), req.user.id]
      );
      if (!existing) return res.status(404).json({ error: 'Inquiry not found.' });

      const allowed = ['new', 'accepted', 'ready', 'completed', 'unavailable', 'responded'];
      const nextStatus = allowed.includes(req.body?.status) ? req.body.status : 'responded';
      const reply = req.body?.seller_reply !== undefined ? String(req.body.seller_reply || '').trim() : existing.seller_reply;
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE equipment_inquiries SET status = ?, seller_reply = ?, responded_at = ?, updated_at = ? WHERE id = ?`,
        [nextStatus, reply || null, now, now, existing.id]
      );

      await createNotification({
        recipientRole: existing.buyer_role || 'farmer',
        recipientUserId: existing.buyer_id,
        eventType: 'equipment_reply',
        title: `Seller Replied: ${existing.item_title}`,
        message: reply
          ? `${req.user.name} (${nextStatus}): "${reply}"`
          : `${req.user.name} marked your request for ${existing.item_title} as ${nextStatus}.`,
        linkTab: 'equipment',
        referenceId: existing.id,
      });

      const updated = await dbGet(
        `SELECT ei.*, fe.title AS item_title, fe.condition AS item_condition, fe.price AS asking_price,
                b.name AS buyer_name, b.phone AS buyer_phone, b.location_name AS buyer_location
         FROM equipment_inquiries ei
         JOIN farm_equipment fe ON fe.id = ei.equipment_id
         JOIN users b ON b.id = ei.buyer_id
         WHERE ei.id = ?`,
        [existing.id]
      );
      res.json({ ok: true, inquiry: updated });
    })
  );
}
