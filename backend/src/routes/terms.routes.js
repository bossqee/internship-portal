const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, academic_year, semester, start_date, end_date, is_current, created_at
       FROM academic_terms
       ORDER BY academic_year DESC, semester DESC`
    );
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const academicYear = Number(req.body.academic_year);
    const semester = Number(req.body.semester);
    const startDate = String(req.body.start_date || '').trim();
    const endDate = String(req.body.end_date || '').trim();
    const isCurrent = Boolean(req.body.is_current);

    if (!Number.isInteger(academicYear) || ![1, 2, 3].includes(semester) || !startDate || !endDate) {
      return sendError(res, 'ข้อมูลภาคเรียนไม่ถูกต้อง (academic_year, semester 1-3, start_date, end_date)', 400);
    }

    const insertedId = await withTransaction(async (conn) => {
      if (isCurrent) {
        await conn.query(`UPDATE academic_terms SET is_current = 0 WHERE is_current = 1`);
      }
      const [result] = await conn.query(
        `INSERT INTO academic_terms (academic_year, semester, start_date, end_date, is_current)
         VALUES (?, ?, ?, ?, ?)`,
        [academicYear, semester, startDate, endDate, isCurrent ? 1 : 0]
      );
      return Number(result.insertId);
    });

    return sendOk(
      res,
      { id: insertedId, academic_year: academicYear, semester, start_date: startDate, end_date: endDate, is_current: isCurrent },
      201
    );
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
