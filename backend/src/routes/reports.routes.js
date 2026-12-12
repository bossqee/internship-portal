const express = require('express');
const { pool } = require('../config/db');
const { sendOk } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/public-stats', async (_req, res, next) => {
  try {
    const [[[counts]], [byDepartment]] = await Promise.all([
      pool.query(
        `SELECT
           (SELECT COUNT(*) FROM companies WHERE is_verified = 1) AS verified_companies,
           (SELECT COUNT(*)
            FROM internship_postings p
            JOIN companies c ON c.id = p.company_id
            WHERE c.is_verified = 1 AND p.status = 'OPEN') AS open_postings,
           (SELECT COALESCE(SUM(p.slots - p.filled_slots), 0)
            FROM internship_postings p
            JOIN companies c ON c.id = p.company_id
            WHERE c.is_verified = 1 AND p.status = 'OPEN') AS total_open_slots,
           (SELECT COUNT(*) FROM student_profiles) AS total_students,
           (SELECT COUNT(*) FROM applications WHERE status = 'APPROVED_COMPLETED') AS approved_internships,
           (SELECT COUNT(*) FROM departments WHERE is_active = 1) AS departments_count`
      ),
      pool.query(
        `SELECT d.id, d.code, d.name_th,
                COUNT(p.id) AS open_postings,
                COALESCE(SUM(p.slots), 0) AS total_slots,
                COALESCE(SUM(p.filled_slots), 0) AS filled_slots,
                COALESCE(SUM(p.slots - p.filled_slots), 0) AS open_slots
         FROM departments d
         LEFT JOIN (
           SELECT p.id, p.department_id, p.slots, p.filled_slots
           FROM internship_postings p
           JOIN companies c ON c.id = p.company_id
           WHERE c.is_verified = 1 AND p.status = 'OPEN'
         ) p ON p.department_id = d.id
         WHERE d.is_active = 1
         GROUP BY d.id, d.code, d.name_th
         ORDER BY d.id ASC`
      ),
    ]);

    res.set('Cache-Control', 'public, max-age=15');
    return sendOk(res, {
      verified_companies: Number(counts.verified_companies || 0),
      open_postings: Number(counts.open_postings || 0),
      total_open_slots: Number(counts.total_open_slots || 0),
      total_students: Number(counts.total_students || 0),
      approved_internships: Number(counts.approved_internships || 0),
      departments_count: Number(counts.departments_count || 0),
      by_department: byDepartment.map((d) => ({
        id: Number(d.id),
        code: d.code,
        name_th: d.name_th,
        open_postings: Number(d.open_postings || 0),
        total_slots: Number(d.total_slots || 0),
        filled_slots: Number(d.filled_slots || 0),
        open_slots: Number(d.open_slots || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/summary', authenticate, requireRoles('advisor', 'company', 'dve_staff', 'admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.termId) {
      conditions.push('a.academic_term_id = ?');
      params.push(Number(req.query.termId));
    }

    if (req.user.role === 'advisor') {
      if (!req.user.advisorScope || !req.user.advisorScope.classroom_id) {
        return sendOk(res, { by_status: [], by_department: [], by_province: [], by_posting_dept: [] });
      }
      conditions.push('sp.department_id = ?');
      params.push(req.user.advisorScope.department_id);
      conditions.push('sp.classroom_id = ?');
      params.push(req.user.advisorScope.classroom_id);
    } else if (req.user.role === 'company') {
      conditions.push('c.owner_user_id = ?');
      params.push(req.user.id);
      conditions.push(
        `(a.company_status <> 'PENDING'
          OR a.status IN ('PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED'))`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const isExec = req.user.role === 'admin' || req.user.role === 'dve_staff';

    const [[byStatus], [byDepartment], provinceRes, postingDeptRes] = await Promise.all([
      pool.query(
        `SELECT a.status, COUNT(*) AS total
         FROM applications a
         JOIN student_profiles sp ON sp.user_id = a.student_user_id
         JOIN internship_postings p ON p.id = a.posting_id
         JOIN companies c ON c.id = p.company_id
         ${whereClause}
         GROUP BY a.status`,
        params
      ),
      pool.query(
        `SELECT d.id AS department_id, d.code, d.name_th AS department_name,
                COUNT(a.id) AS total_applications,
                SUM(CASE WHEN a.status = 'APPROVED_COMPLETED' THEN 1 ELSE 0 END) AS approved_completed
         FROM applications a
         JOIN student_profiles sp ON sp.user_id = a.student_user_id
         JOIN departments d ON d.id = sp.department_id
         JOIN internship_postings p ON p.id = a.posting_id
         JOIN companies c ON c.id = p.company_id
         ${whereClause}
         GROUP BY d.id, d.code, d.name_th
         ORDER BY total_applications DESC, d.name_th ASC`,
        params
      ),
      isExec
        ? pool.query(
            `SELECT province,
                    COUNT(*) AS total,
                    SUM(is_verified = 1) AS verified,
                    SUM(is_verified = 0) AS unverified
             FROM companies
             GROUP BY province
             ORDER BY total DESC, province ASC
             LIMIT 8`
          )
        : Promise.resolve([[]]),
      isExec
        ? pool.query(
            `SELECT d.id, d.code, d.name_th,
                    COUNT(p.id) AS postings,
                    COALESCE(SUM(p.slots), 0) AS total_slots,
                    COALESCE(SUM(p.filled_slots), 0) AS filled_slots,
                    COALESCE(SUM(p.slots - p.filled_slots), 0) AS open_slots
             FROM departments d
             LEFT JOIN internship_postings p ON p.department_id = d.id AND p.status = 'OPEN'
             WHERE d.is_active = 1
             GROUP BY d.id, d.code, d.name_th
             ORDER BY total_slots DESC, d.id ASC`
          )
        : Promise.resolve([[]]),
    ]);

    return sendOk(res, {
      by_status: byStatus.map((s) => ({ status: s.status, total: Number(s.total || 0) })),
      by_department: byDepartment.map((d) => ({
        department_id: Number(d.department_id),
        code: d.code,
        department_name: d.department_name,
        total_applications: Number(d.total_applications || 0),
        approved_completed: Number(d.approved_completed || 0),
      })),
      by_province: (provinceRes[0] || []).map((p) => ({
        province: p.province,
        total: Number(p.total || 0),
        verified: Number(p.verified || 0),
        unverified: Number(p.unverified || 0),
      })),
      by_posting_dept: (postingDeptRes[0] || []).map((d) => ({
        id: Number(d.id),
        code: d.code,
        name_th: d.name_th,
        postings: Number(d.postings || 0),
        total_slots: Number(d.total_slots || 0),
        filled_slots: Number(d.filled_slots || 0),
        open_slots: Number(d.open_slots || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
