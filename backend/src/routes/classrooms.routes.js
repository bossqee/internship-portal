const express = require('express');
const { pool } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

async function validateAdvisorDepartment(advisorUserId, departmentId) {
  const [rows] = await pool.query(
    `SELECT u.role, ap.department_id
     FROM users u
     LEFT JOIN advisor_profiles ap ON ap.user_id = u.id
     WHERE u.id = ? AND u.is_active = 1
     LIMIT 1`,
    [advisorUserId]
  );

  if (!rows.length || rows[0].role !== 'advisor') {
    return { ok: false, message: 'ผู้ใช้ที่ระบุไม่ได้มีบทบาทเป็นครูที่ปรึกษา' };
  }
  if (!rows[0].department_id || Number(rows[0].department_id) !== Number(departmentId)) {
    return { ok: false, message: 'ครูที่ปรึกษาต้องสังกัดแผนก/สาขาวิชาเดียวกับห้องเรียน (BR-10)' };
  }
  return { ok: true };
}

router.get('/', authenticate, requireRoles('advisor', 'dve_staff', 'admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'advisor') {
      if (!req.user.advisorScope || !req.user.advisorScope.department_id) {
        return sendOk(res, []);
      }
      conditions.push('c.advisor_user_id = ?');
      params.push(req.user.id);
      conditions.push('c.department_id = ?');
      params.push(req.user.advisorScope.department_id);
    } else {
      if (req.query.departmentId) {
        conditions.push('c.department_id = ?');
        params.push(Number(req.query.departmentId));
      }
      if (req.query.termId) {
        conditions.push('c.academic_term_id = ?');
        params.push(Number(req.query.termId));
      }
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT c.id, c.department_id, d.name_th AS department_name,
              c.academic_term_id, t.academic_year, t.semester,
              c.grade_level, c.room_name, c.advisor_user_id, u.full_name AS advisor_name
       FROM classrooms c
       JOIN departments d ON d.id = c.department_id
       JOIN academic_terms t ON t.id = c.academic_term_id
       LEFT JOIN users u ON u.id = c.advisor_user_id
       ${whereClause}
       ORDER BY t.academic_year DESC, t.semester DESC, d.name_th ASC, c.grade_level ASC, c.room_name ASC`,
      params
    );

    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const departmentId = Number(req.body.department_id);
    const academicTermId = Number(req.body.academic_term_id);
    const gradeLevel = String(req.body.grade_level || '').trim();
    const roomName = String(req.body.room_name || '').trim();
    const advisorUserId = req.body.advisor_user_id ? Number(req.body.advisor_user_id) : null;

    if (!departmentId || !academicTermId || !gradeLevel || !roomName) {
      return sendError(res, 'กรุณาระบุ department_id, academic_term_id, grade_level และ room_name', 400);
    }

    if (advisorUserId) {
      const check = await validateAdvisorDepartment(advisorUserId, departmentId);
      if (!check.ok) {
        return sendError(res, check.message, 400);
      }
    }

    const [result] = await pool.query(
      `INSERT INTO classrooms (department_id, academic_term_id, grade_level, room_name, advisor_user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [departmentId, academicTermId, gradeLevel, roomName, advisorUserId]
    );

    return sendOk(
      res,
      {
        id: Number(result.insertId),
        department_id: departmentId,
        academic_term_id: academicTermId,
        grade_level: gradeLevel,
        room_name: roomName,
        advisor_user_id: advisorUserId,
      },
      201
    );
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, requireRoles('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.query(`SELECT id, department_id FROM classrooms WHERE id = ? LIMIT 1`, [id]);
    if (!existingRows.length) {
      return sendError(res, 'ไม่พบห้องเรียนที่ระบุ', 404);
    }

    const targetDeptId = req.body.department_id !== undefined ? Number(req.body.department_id) : Number(existingRows[0].department_id);
    const updates = [];
    const params = [];

    if (req.body.department_id !== undefined) {
      updates.push('department_id = ?');
      params.push(targetDeptId);
    }
    if (req.body.grade_level !== undefined) {
      updates.push('grade_level = ?');
      params.push(String(req.body.grade_level).trim());
    }
    if (req.body.room_name !== undefined) {
      updates.push('room_name = ?');
      params.push(String(req.body.room_name).trim());
    }
    if (req.body.advisor_user_id !== undefined) {
      const advisorId = req.body.advisor_user_id ? Number(req.body.advisor_user_id) : null;
      if (advisorId) {
        const check = await validateAdvisorDepartment(advisorId, targetDeptId);
        if (!check.ok) {
          return sendError(res, check.message, 400);
        }
      }
      updates.push('advisor_user_id = ?');
      params.push(advisorId);
    }

    if (!updates.length) {
      return sendError(res, 'ไม่มีข้อมูลสำหรับอัปเดต', 400);
    }

    params.push(id);
    await pool.query(`UPDATE classrooms SET ${updates.join(', ')} WHERE id = ?`, params);
    return sendOk(res, { id, updated: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
