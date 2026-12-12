const express = require('express');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate } = require('../middleware/auth');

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
