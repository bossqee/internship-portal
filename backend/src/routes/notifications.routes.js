const express = require('express');
const config = require('../config/env');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate } = require('../middleware/auth');
const { isPushConfigured, ensurePushTable, sendPushToUsers } = require('../utils/webPush');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, message, related_application_id, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/vapid-public-key', authenticate, (_req, res) => {
  const enabled = isPushConfigured();
  return sendOk(res, {
    enabled,
    publicKey: enabled ? config.webPush.publicKey : null,
  });
});

router.post('/subscribe', authenticate, async (req, res, next) => {
  try {
    await ensurePushTable();
    const sub = req.body?.subscription;
    const endpoint = String(sub?.endpoint || '').trim();
    const p256dh = String(sub?.keys?.p256dh || '').trim();
    const auth = String(sub?.keys?.auth || '').trim();

    if (!endpoint || !p256dh || !auth) {
      return sendError(res, 'ข้อมูลการสมัครรับแจ้งเตือนไม่ครบถ้วน', 400);
    }
    if (endpoint.length > 500) {
      return sendError(res, 'Endpoint ยาวเกินกำหนด', 400);
    }

    const userAgent = String(req.headers['user-agent'] || '').slice(0, 255) || null;

    await pool.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         user_id = VALUES(user_id),
         p256dh = VALUES(p256dh),
         auth = VALUES(auth),
         user_agent = VALUES(user_agent),
         updated_at = NOW()`,
      [req.user.id, endpoint, p256dh, auth, userAgent]
    );

    return sendOk(res, { subscribed: true }, 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/unsubscribe', authenticate, async (req, res, next) => {
  try {
    await ensurePushTable();
    const endpoint = String(req.body?.endpoint || '').trim();
    if (!endpoint) {
      return sendError(res, 'กรุณาระบุ endpoint', 400);
    }

    await pool.query(
      `DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?`,
      [endpoint, req.user.id]
    );

    return sendOk(res, { unsubscribed: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/test', authenticate, async (req, res, next) => {
  try {
    const result = await sendPushToUsers([req.user.id], {
      title: 'ทดสอบการแจ้งเตือน',
      body: 'ระบบแจ้งเตือน Web Push วิทยาลัยเทคนิคชลบุรีพร้อมใช้งานแล้ว',
      url: '/',
      tag: 'ctc-test',
    });
    return sendOk(res, result);
  } catch (err) {
    return next(err);
  }
});

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await pool.query(`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`, [req.user.id]);
    return sendOk(res, { updated: true });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query(
      `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
      [id, req.user.id]
    );
    if (!result.affectedRows) {
      return sendError(res, 'ไม่พบการแจ้งเตือนที่ระบุ', 404);
    }
    return sendOk(res, { id, is_read: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
