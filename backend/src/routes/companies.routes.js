const express = require('express');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');
const { sendPushToUsers } = require('../utils/webPush');

const router = express.Router();

router.get('/', authenticate, requireRoles('dve_staff', 'admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];
    if (req.query.verified === '0' || req.query.verified === '1') {
      conditions.push('c.is_verified = ?');
      params.push(Number(req.query.verified));
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT c.*, u.email AS account_email, u.full_name AS owner_name
       FROM companies c
       JOIN users u ON u.id = c.owner_user_id
       ${whereClause}
       ORDER BY c.is_verified ASC, c.created_at DESC`,
      params
    );
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, requireRoles('company'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(`SELECT * FROM companies WHERE owner_user_id = ? LIMIT 1`, [req.user.id]);
    if (!rows.length) {
      return sendError(res, 'ไม่พบข้อมูลสถานประกอบการของบัญชีนี้', 404);
    }
    return sendOk(res, rows[0]);
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', authenticate, requireRoles('company'), async (req, res, next) => {
  try {
    const allowed = ['company_name', 'tax_id', 'business_type', 'address', 'province', 'contact_person', 'contact_phone', 'contact_email'];
    const updates = [];
    const params = [];

    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(req.body[field] === null ? null : String(req.body[field]).trim());
      }
    }

    if (!updates.length) {
      return sendError(res, 'ไม่มีข้อมูลสำหรับอัปเดต', 400);
    }

    params.push(req.user.id);
    const [result] = await pool.query(`UPDATE companies SET ${updates.join(', ')} WHERE owner_user_id = ?`, params);
    if (!result.affectedRows) {
      return sendError(res, 'ไม่พบข้อมูลสถานประกอบการ', 404);
    }

    return sendOk(res, { updated: true });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/verify', authenticate, requireRoles('dve_staff', 'admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const isVerified = req.body.is_verified === undefined ? true : Boolean(req.body.is_verified);

    const [rows] = await pool.query(`SELECT id, owner_user_id, company_name FROM companies WHERE id = ? LIMIT 1`, [id]);
    if (!rows.length) {
      return sendError(res, 'ไม่พบสถานประกอบการที่ระบุ', 404);
    }

    await pool.query(
      `UPDATE companies
       SET is_verified = ?, verified_by_user_id = ?, verified_at = NOW()
       WHERE id = ?`,
      [isVerified ? 1 : 0, req.user.id, id]
    );

    const notifTitle = isVerified
      ? 'สถานประกอบการได้รับการยืนยันแล้ว'
      : 'สถานะการยืนยันสถานประกอบการถูกปรับปรุง';
    const notifMessage = isVerified
      ? `บริษัท ${rows[0].company_name} ได้รับการยืนยันเรียบร้อยแล้ว สามารถลงประกาศรับสมัครฝึกงานได้ทันที`
      : `สถานะการยืนยันของ ${rows[0].company_name} ถูกปิดชั่วคราว กรุณาติดต่อเจ้าหน้าที่ทวิภาคี`;

    await pool.query(
      `INSERT INTO notifications (user_id, title, message)
       VALUES (?, ?, ?)`,
      [rows[0].owner_user_id, notifTitle, notifMessage]
    );

    setImmediate(() => {
      sendPushToUsers([Number(rows[0].owner_user_id)], {
        title: notifTitle,
        body: notifMessage,
        url: '/company',
      }).catch(() => {});
    });

    return sendOk(res, { id, is_verified: isVerified });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
