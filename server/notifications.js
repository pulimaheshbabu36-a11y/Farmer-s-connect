import { dbAll, dbGet, dbInsert, dbRun } from './db.js';

/**
 * Persist a notification alert for a user, role broadcast, or all users.
 */
export async function createNotification({
  recipientRole,
  recipientUserId = null,
  eventType,
  title,
  message,
  linkTab = null,
  referenceId = null,
}) {
  const now = new Date().toISOString();
  const id = await dbInsert(
    `INSERT INTO notifications (recipient_role, recipient_user_id, event_type, title, message, link_tab, reference_id, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?) RETURNING id`,
    [
      recipientRole,
      recipientUserId,
      eventType,
      String(title).trim(),
      String(message).trim(),
      linkTab,
      referenceId,
      now,
    ]
  );
  return dbGet(`SELECT * FROM notifications WHERE id = ?`, [id]);
}

/**
 * Record the latest app/data change timestamp so clients can surface update alerts.
 */
export async function bumpAppUpdatedAt() {
  const now = new Date().toISOString();
  await dbRun(
    `INSERT INTO site_settings (key, value) VALUES ('app_updated_at', ?)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [now]
  );
  return now;
}

/**
 * Return notifications visible to a signed-in farmer or shop owner, plus unread count.
 */
export async function getUserNotifications(user) {
  const rows = await dbAll(
    `SELECT n.*,
            CASE
              WHEN n.recipient_user_id IS NOT NULL THEN n.is_read
              WHEN nr.notification_id IS NOT NULL THEN 1
              ELSE 0
            END AS effective_read
     FROM notifications n
     LEFT JOIN notification_reads nr
       ON nr.notification_id = n.id AND nr.user_id = ?
     WHERE (n.recipient_user_id = ?)
        OR (n.recipient_user_id IS NULL AND n.recipient_role IN ('all', ?) AND n.created_at >= ?)
     ORDER BY n.id DESC
     LIMIT 40`,
    [user.id, user.id, user.role, user.created_at || '1970-01-01T00:00:00.000Z']
  );

  const notifications = rows.map((r) => ({
    ...r,
    is_read: Number(r.effective_read) === 1,
  }));
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  return { notifications, unreadCount };
}

/**
 * Mark a single user-visible notification as read.
 */
export async function markUserNotificationRead(user, notificationId) {
  const row = await dbGet(`SELECT * FROM notifications WHERE id = ?`, [Number(notificationId)]);
  if (!row) return false;

  if (row.recipient_user_id === user.id) {
    await dbRun(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_user_id = ?`, [
      row.id,
      user.id,
    ]);
    return true;
  }

  if (row.recipient_user_id === null && (row.recipient_role === 'all' || row.recipient_role === user.role)) {
    await dbRun(
      `INSERT INTO notification_reads (notification_id, user_id, read_at)
       VALUES (?, ?, ?)
       ON CONFLICT (notification_id, user_id) DO NOTHING`,
      [row.id, user.id, new Date().toISOString()]
    );
    return true;
  }

  return false;
}

/**
 * Mark all user-visible notifications as read.
 */
export async function markAllUserNotificationsRead(user) {
  await dbRun(`UPDATE notifications SET is_read = 1 WHERE recipient_user_id = ? AND is_read = 0`, [
    user.id,
  ]);
  const broadcasts = await dbAll(
    `SELECT id FROM notifications
     WHERE recipient_user_id IS NULL AND recipient_role IN ('all', ?)`,
    [user.role]
  );
  const now = new Date().toISOString();
  for (const b of broadcasts) {
    await dbRun(
      `INSERT INTO notification_reads (notification_id, user_id, read_at)
       VALUES (?, ?, ?)
       ON CONFLICT (notification_id, user_id) DO NOTHING`,
      [b.id, user.id, now]
    );
  }
}

/**
 * Return notifications targeted to the private Admin Control Center.
 */
export async function getAdminNotifications() {
  const rows = await dbAll(
    `SELECT * FROM notifications
     WHERE recipient_role = 'admin'
     ORDER BY id DESC
     LIMIT 50`
  );
  const notifications = rows.map((r) => ({ ...r, is_read: Number(r.is_read) === 1 }));
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  return { notifications, unreadCount };
}

export async function markAdminNotificationRead(notificationId) {
  await dbRun(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_role = 'admin'`, [
    Number(notificationId),
  ]);
}

export async function markAllAdminNotificationsRead() {
  await dbRun(`UPDATE notifications SET is_read = 1 WHERE recipient_role = 'admin' AND is_read = 0`);
}
