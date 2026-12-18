const config = require('../config/env');
const { pool } = require('../config/db');

let webpushInstance = null;
let vapidConfigured = false;
let tableEnsured = false;

function isPushConfigured() {
  return Boolean(config.webPush?.publicKey && config.webPush?.privateKey);
}

async function getWebPush() {
  if (!webpushInstance) {
    const imported = await import('web-push');
    webpushInstance = imported.default || imported;
  }
  if (!vapidConfigured && isPushConfigured()) {
    webpushInstance.setVapidDetails(
      config.webPush.subject || 'mailto:dve@ctc.ac.th',
      config.webPush.publicKey,
      config.webPush.privateKey
    );
    vapidConfigured = true;
  }
  return webpushInstance;
}

function formatPushTitle(rawTitle) {
  const title = String(rawTitle || 'แจ้งเตือนระบบฝึกงาน').trim();
  if (/^[✅⚠️❌🔔📋]/.test(title)) return title;
  if (/ไม่อนุมัติ|ไม่ผ่าน|ไม่ได้ตอบรับ/.test(title)) return `❌ ${title}`;
  if (/แก้ไข|ส่งกลับ|ปรับปรุง/.test(title)) return `⚠️ ${title}`;
  if (/อนุมัติ|ตอบรับ|ผ่าน|ยืนยันแล้ว|เรียบร้อย/.test(title)) return `✅ ${title}`;
  if (/ทดสอบ/.test(title)) return `🔔 ${title}`;
  return `📋 ${title}`;
}

async function ensurePushTable() {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id BIGINT UNSIGNED NOT NULL,
      endpoint VARCHAR(500) NOT NULL,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(255) NOT NULL,
      user_agent VARCHAR(255) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_push_endpoint (endpoint),
      KEY idx_push_user (user_id),
      CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
  tableEnsured = true;
}

async function sendPushToUsers(userIds, payload = {}) {
  const uniqueIds = [...new Set((userIds || []).map(Number).filter((id) => id > 0))];
  if (!uniqueIds.length || !isPushConfigured()) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }

  try {
    await ensurePushTable();
    const webpush = await getWebPush();

    const [subs] = await pool.query(
      `SELECT id, endpoint, p256dh, auth
       FROM push_subscriptions
       WHERE user_id IN (?)`,
      [uniqueIds]
    );

    if (!subs.length) {
      return { sent: 0, failed: 0, removed: 0 };
    }

    const bodyJson = JSON.stringify({
      title: formatPushTitle(payload.title),
      body: payload.body || '',
      url: payload.url || '/',
      icon: payload.icon || '/ctc-logo.png',
      badge: payload.badge || '/ctc-logo.png',
      tag: payload.tag || 'ctc-internship',
      timestamp: Date.now(),
      actions: payload.actions || [
        { action: 'open', title: 'ดูรายละเอียด' },
        { action: 'dismiss', title: 'ปิด' },
      ],
    });

    const results = await Promise.allSettled(
      subs.map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          bodyJson
        )
      )
    );

    let sent = 0;
    let failed = 0;
    const staleIds = [];

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        sent += 1;
      } else {
        failed += 1;
        const code = res.reason?.statusCode;
        if (code === 404 || code === 410) {
          staleIds.push(subs[idx].id);
        }
      }
    });

    if (staleIds.length > 0) {
      await pool.query('DELETE FROM push_subscriptions WHERE id IN (?)', [staleIds]);
    }

    return { sent, failed, removed: staleIds.length };
  } catch (err) {
    console.warn('[WebPush] Error:', err.message);
    return { sent: 0, failed: 0, removed: 0, error: err.message };
  }
}

module.exports = {
  isPushConfigured,
  ensurePushTable,
  sendPushToUsers,
};
