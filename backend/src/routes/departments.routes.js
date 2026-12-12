const express = require('express');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_LEVELS = ['VOC_CERT', 'HIGH_VOC', 'BOTH'];

router.get('/', async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const sql = includeInactive
      ? `SELECT id, code, name_th, level_type, is_active, created_at, updated_at
         FROM departments
         ORDER BY name_th ASC`
      : `SELECT id, code, name_th, level_type, is_active
         FROM departments
         WHERE is_active = 1
         ORDER BY name_th ASC`;

    const [rows] = await pool.query(sql);
    if (!includeInactive) {
      res.set('Cache-Control', 'public, max-age=30');
    }
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const code = String(req.body.code || '').trim().toUpperCase();
    const nameTh = String(req.body.name_th || '').trim();
    const levelType = String(req.body.level_type || 'BOTH').trim().toUpperCase();
    const isActive = req.body.is_active === undefined ? 1 : req.body.is_active ? 1 : 0;

    if (!code || !nameTh || !ALLOWED_LEVELS.includes(levelType)) {
      return sendError(res, 'ข้อมูลสาขาวิชาไม่ถูกต้อง (ต้องระบุ code, name_th และ level_type)', 400);
    }

    const [result] = await pool.query(
      `INSERT INTO departments (code, name_th, level_type, is_active) VALUES (?, ?, ?, ?)`,
      [code, nameTh, levelType, isActive]
    );

    return sendOk(
      res,
      { id: Number(result.insertId), code, name_th: nameTh, level_type: levelType, is_active: Boolean(isActive) },
      201
    );
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 'รหัสสาขาวิชาไม่ถูกต้อง', 400);
    }

    const updates = [];
    const params = [];

    if (req.body.code !== undefined) {
      updates.push('code = ?');
      params.push(String(req.body.code).trim().toUpperCase());
    }
    if (req.body.name_th !== undefined) {
      updates.push('name_th = ?');
      params.push(String(req.body.name_th).trim());
    }
    if (req.body.level_type !== undefined) {
      const lvl = String(req.body.level_type).trim().toUpperCase();
      if (!ALLOWED_LEVELS.includes(lvl)) {
        return sendError(res, 'level_type ไม่ถูกต้อง', 400);
      }
      updates.push('level_type = ?');
      params.push(lvl);
    }
    if (req.body.is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(req.body.is_active ? 1 : 0);
    }

    if (!updates.length) {
      return sendError(res, 'ไม่มีข้อมูลสำหรับอัปเดต', 400);
    }

    params.push(id);
    const [result] = await pool.query(`UPDATE departments SET ${updates.join(', ')} WHERE id = ?`, params);
    if (!result.affectedRows) {
      return sendError(res, 'ไม่พบสาขาวิชาที่ระบุ', 404);
    }

    return sendOk(res, { id, updated: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
