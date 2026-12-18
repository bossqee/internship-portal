const express = require('express');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_STATUSES = ['DRAFT', 'OPEN', 'CLOSED'];

function normalizeSearchTerm(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (['กทม', 'กทม.', 'bkk', 'bangkok'].includes(lower)) {
    return 'กรุงเทพ';
  }
  return trimmed;
}

router.get('/', async (req, res, next) => {
  try {
    const conditions = ["c.is_verified = 1", "p.status = 'OPEN'"];
    const params = [];

    if (req.query.termId) {
      conditions.push('p.academic_term_id = ?');
      params.push(Number(req.query.termId));
    }
    if (req.query.departmentId) {
      conditions.push('p.department_id = ?');
      params.push(Number(req.query.departmentId));
    }
    if (req.query.province) {
      const prov = normalizeSearchTerm(req.query.province);
      if (prov) {
        conditions.push('c.province LIKE ?');
        params.push(`%${prov}%`);
      }
    }
    if (req.query.q) {
      const normalizedQ = normalizeSearchTerm(req.query.q);
      if (normalizedQ) {
        const kw = `%${normalizedQ}%`;
        conditions.push(
          '(p.title LIKE ? OR c.company_name LIKE ? OR p.work_location LIKE ? OR c.province LIKE ? OR d.name_th LIKE ? OR p.description LIKE ?)'
        );
        params.push(kw, kw, kw, kw, kw, kw);
      }
    }

    const [rows] = await pool.query(
      `SELECT p.id, p.company_id, c.company_name, c.province, c.business_type,
              p.department_id, d.name_th AS department_name, d.code AS department_code,
              p.academic_term_id, t.academic_year, t.semester,
              p.title, p.work_location, p.allowance_info, p.slots, p.filled_slots,
              (p.slots - p.filled_slots) AS remaining_slots,
              p.status, p.application_deadline, p.created_at
       FROM internship_postings p
       JOIN companies c ON c.id = p.company_id
       JOIN departments d ON d.id = p.department_id
       JOIN academic_terms t ON t.id = p.academic_term_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.created_at DESC`,
      params
    );
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/mine', authenticate, requireRoles('company'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, d.name_th AS department_name, t.academic_year, t.semester
       FROM internship_postings p
       JOIN companies c ON c.id = p.company_id
       JOIN departments d ON d.id = p.department_id
       JOIN academic_terms t ON t.id = p.academic_term_id
       WHERE c.owner_user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT p.*, c.company_name, c.address AS company_address, c.province, c.business_type,
              c.contact_person, c.contact_phone, c.is_verified,
              d.name_th AS department_name, d.code AS department_code,
              t.academic_year, t.semester
       FROM internship_postings p
       JOIN companies c ON c.id = p.company_id
       JOIN departments d ON d.id = p.department_id
       JOIN academic_terms t ON t.id = p.academic_term_id
       WHERE p.id = ?
       LIMIT 1`,
      [id]
    );
    if (!rows.length) {
      return sendError(res, 'ไม่พบประกาศรับสมัครฝึกงานที่ระบุ', 404);
    }
    return sendOk(res, rows[0]);
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRoles('company', 'admin'), async (req, res, next) => {
  try {
    let companyId;
    if (req.user.role === 'company') {
      const [compRows] = await pool.query(
        `SELECT id, is_verified FROM companies WHERE owner_user_id = ? LIMIT 1`,
        [req.user.id]
      );
      if (!compRows.length) {
        return sendError(res, 'ไม่พบข้อมูลสถานประกอบการของคุณ', 404);
      }
      if (!compRows[0].is_verified) {
        return sendError(res, 'สถานประกอบการต้องผ่านการยืนยันจากเจ้าหน้าที่ทวิภาคีหรือผู้ดูแลระบบก่อนจึงจะลงประกาศได้ (BR-04)', 403);
      }
      companyId = Number(compRows[0].id);
    } else {
      companyId = Number(req.body.company_id);
      if (!companyId) {
        return sendError(res, 'กรุณาระบุ company_id', 400);
      }
    }

    const departmentId = Number(req.body.department_id);
    const academicTermId = Number(req.body.academic_term_id);
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const requirements = req.body.requirements ? String(req.body.requirements).trim() : null;
    const workLocation = String(req.body.work_location || '').trim();
    const allowanceInfo = req.body.allowance_info ? String(req.body.allowance_info).trim() : null;
    const slots = Number(req.body.slots || 1);
    const status = String(req.body.status || 'OPEN').trim().toUpperCase();
    const applicationDeadline = String(req.body.application_deadline || '').trim();

    if (!departmentId || !academicTermId || !title || !description || !workLocation || !applicationDeadline || slots < 1) {
      return sendError(res, 'กรุณากรอกข้อมูลประกาศรับสมัครฝึกงานให้ครบถ้วน', 400);
    }
    if (!ALLOWED_STATUSES.includes(status)) {
      return sendError(res, 'status ของประกาศไม่ถูกต้อง', 400);
    }

    const [result] = await pool.query(
      `INSERT INTO internship_postings (
         company_id, department_id, academic_term_id, title, description,
         requirements, work_location, allowance_info, slots, filled_slots, status, application_deadline
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [companyId, departmentId, academicTermId, title, description, requirements, workLocation, allowanceInfo, slots, status, applicationDeadline]
    );

    return sendOk(res, { id: Number(result.insertId), status }, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('company', 'admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT p.id, p.filled_slots, c.owner_user_id
       FROM internship_postings p
       JOIN companies c ON c.id = p.company_id
       WHERE p.id = ?
       LIMIT 1`,
      [id]
    );
    if (!rows.length) {
      return sendError(res, 'ไม่พบประกาศที่ระบุ', 404);
    }
    if (req.user.role === 'company' && Number(rows[0].owner_user_id) !== req.user.id) {
      return sendError(res, 'คุณไม่มีสิทธิ์แก้ไขประกาศของสถานประกอบการอื่น', 403);
    }

    const updates = [];
    const params = [];
    const textFields = ['title', 'description', 'requirements', 'work_location', 'allowance_info', 'application_deadline'];
    for (const f of textFields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f] === null ? null : String(req.body[f]).trim());
      }
    }

    if (req.body.department_id !== undefined) {
      updates.push('department_id = ?');
      params.push(Number(req.body.department_id));
    }

    if (req.body.slots !== undefined) {
      const nextSlots = Number(req.body.slots);
      if (!Number.isInteger(nextSlots) || nextSlots < Number(rows[0].filled_slots)) {
        return sendError(res, `จำนวนรับต้องไม่น้อยกว่าจำนวนผู้ที่รับแล้ว (${rows[0].filled_slots} คน)`, 400);
      }
      updates.push('slots = ?');
      params.push(nextSlots);
    }

    if (req.body.status !== undefined) {
      const nextStatus = String(req.body.status).trim().toUpperCase();
      if (!ALLOWED_STATUSES.includes(nextStatus)) {
        return sendError(res, 'status ไม่ถูกต้อง', 400);
      }
      updates.push('status = ?');
      params.push(nextStatus);
    }

    if (!updates.length) {
      return sendError(res, 'ไม่มีข้อมูลสำหรับอัปเดต', 400);
    }

    params.push(id);
    await pool.query(`UPDATE internship_postings SET ${updates.join(', ')} WHERE id = ?`, params);
    return sendOk(res, { id, updated: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
