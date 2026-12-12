const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { hashSecret, generateInviteCode } = require('../utils/crypto');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_RELATIONSHIPS = ['บิดา', 'มารดา', 'ผู้ปกครอง'];

function assertAdvisorStudentScope(reqUser, studentProfile) {
  if (reqUser.role !== 'advisor') return true;
  if (!reqUser.advisorScope || !reqUser.advisorScope.classroom_id) return false;
  return (
    Number(studentProfile.department_id) === Number(reqUser.advisorScope.department_id) &&
    Number(studentProfile.classroom_id) === Number(reqUser.advisorScope.classroom_id)
  );
}

router.post('/invites/parent', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM student_parents
       WHERE student_user_id = ? AND verification_status IN ('PENDING_VERIFY', 'VERIFIED')`,
      [req.user.id]
    );
    if (Number(countRows[0].cnt) >= 2) {
      return sendError(res, 'คุณมีบัญชีผู้ปกครองผูกอยู่ครบจำนวนสูงสุด (2 บัญชี) แล้ว', 400);
    }

    const code = generateInviteCode();
    const [result] = await pool.query(
      `INSERT INTO parent_invite_codes (student_user_id, code, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
      [req.user.id, code]
    );

    const [rows] = await pool.query(`SELECT expires_at FROM parent_invite_codes WHERE id = ?`, [result.insertId]);
    return sendOk(res, { code, expires_at: rows[0].expires_at }, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/student-parents', authenticate, requireRoles('student', 'advisor', 'admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'student') {
      conditions.push('sp.student_user_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'advisor') {
      if (!req.user.advisorScope || !req.user.advisorScope.classroom_id) {
        return sendOk(res, []);
      }
      conditions.push('st.department_id = ?');
      params.push(req.user.advisorScope.department_id);
      conditions.push('st.classroom_id = ?');
      params.push(req.user.advisorScope.classroom_id);
    } else if (req.query.studentUserId) {
      conditions.push('sp.student_user_id = ?');
      params.push(Number(req.query.studentUserId));
    }

    if (req.query.status) {
      conditions.push('sp.verification_status = ?');
      params.push(String(req.query.status).trim());
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT sp.id, sp.student_user_id, su.full_name AS student_name, st.student_code,
              st.department_id, st.classroom_id,
              sp.parent_user_id, pu.full_name AS parent_name, pu.phone AS parent_phone, pu.email AS parent_email,
              sp.relationship_type, sp.verification_status, sp.verified_by_user_id, sp.verified_at, sp.created_at
       FROM student_parents sp
       JOIN users su ON su.id = sp.student_user_id
       JOIN student_profiles st ON st.user_id = sp.student_user_id
       JOIN users pu ON pu.id = sp.parent_user_id
       ${whereClause}
       ORDER BY sp.created_at DESC`,
      params
    );

    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/student-parents', authenticate, requireRoles('advisor', 'admin'), async (req, res, next) => {
  try {
    const studentUserId = Number(req.body.student_user_id);
    const parentPhone = String(req.body.parent_phone || '').trim();
    const parentFullName = String(req.body.parent_full_name || '').trim();
    const parentEmail = req.body.parent_email ? String(req.body.parent_email).trim().toLowerCase() : null;
    const parentPassword = req.body.parent_password ? String(req.body.parent_password) : '';
    const relationshipType = String(req.body.relationship_type || 'ผู้ปกครอง').trim();

    if (!studentUserId || !/^0\d{8,9}$/.test(parentPhone)) {
      return sendError(res, 'กรุณาระบุ student_user_id และเบอร์มือถือผู้ปกครองที่ถูกต้อง', 400);
    }
    if (!ALLOWED_RELATIONSHIPS.includes(relationshipType)) {
      return sendError(res, 'ความสัมพันธ์ต้องเป็น บิดา, มารดา หรือ ผู้ปกครอง', 400);
    }

    const [studentRows] = await pool.query(
      `SELECT u.id, u.phone, u.email, sp.department_id, sp.classroom_id
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [studentUserId]
    );
    if (!studentRows.length) {
      return sendError(res, 'ไม่พบข้อมูลนักเรียนที่ระบุ', 404);
    }

    const student = studentRows[0];
    if (!assertAdvisorStudentScope(req.user, student)) {
      return sendError(res, 'คุณไม่มีสิทธิ์ผูกผู้ปกครองให้นักเรียนนอกห้องเรียนหรือนอกแผนกของตน (BR-10)', 403);
    }

    if ((student.phone && student.phone === parentPhone) || (student.email && parentEmail && student.email.toLowerCase() === parentEmail)) {
      return sendError(res, 'ไม่อนุญาตให้ใช้เบอร์โทรหรืออีเมลซ้ำกับบัญชีนักเรียน', 400);
    }

    const created = await withTransaction(async (conn) => {
      const [countRows] = await conn.query(
        `SELECT COUNT(*) AS cnt
         FROM student_parents
         WHERE student_user_id = ? AND verification_status IN ('PENDING_VERIFY', 'VERIFIED')`,
        [studentUserId]
      );
      if (Number(countRows[0].cnt) >= 2) {
        const err = new Error('นักเรียนคนนี้มีผู้ปกครองผูกครบ 2 บัญชีแล้ว');
        err.status = 400;
        throw err;
      }

      const [existingParents] = await conn.query(
        `SELECT id, role FROM users WHERE phone = ? OR login_id = ? LIMIT 1`,
        [parentPhone, parentPhone]
      );

      let parentUserId;
      if (existingParents.length) {
        if (existingParents[0].role !== 'parent') {
          const err = new Error('เบอร์มือถือนี้ถูกใช้งานโดยบัญชีบทบาทอื่นแล้ว');
          err.status = 409;
          throw err;
        }
        parentUserId = Number(existingParents[0].id);
      } else {
        if (!parentFullName || parentPassword.length < 8) {
          const err = new Error('การสร้างบัญชีผู้ปกครองใหม่ต้องระบุชื่อ-นามสกุล และรหัสผ่านเริ่มต้นอย่างน้อย 8 ตัวอักษร');
          err.status = 400;
          throw err;
        }
        const passwordHash = await hashSecret(parentPassword);
        const [userInsert] = await conn.query(
          `INSERT INTO users (role, login_id, email, phone, password_hash, full_name, is_active, must_change_password)
           VALUES ('parent', ?, ?, ?, ?, ?, 1, 1)`,
          [parentPhone, parentEmail, parentPhone, passwordHash, parentFullName]
        );
        parentUserId = Number(userInsert.insertId);
      }

      const [relInsert] = await conn.query(
        `INSERT INTO student_parents (
           student_user_id, parent_user_id, relationship_type,
           verification_status, verified_by_user_id, verified_at
         ) VALUES (?, ?, ?, 'VERIFIED', ?, NOW())`,
        [studentUserId, parentUserId, relationshipType, req.user.id]
      );

      return {
        id: Number(relInsert.insertId),
        student_user_id: studentUserId,
        parent_user_id: parentUserId,
        verification_status: 'VERIFIED',
      };
    });

    return sendOk(res, created, 201);
  } catch (err) {
    return next(err);
  }
});

router.patch('/student-parents/:id/verify', authenticate, requireRoles('advisor', 'admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '').trim().toUpperCase();
    if (!['VERIFIED', 'REJECTED'].includes(status)) {
      return sendError(res, 'status ต้องเป็น VERIFIED หรือ REJECTED', 400);
    }

    const [relRows] = await pool.query(
      `SELECT sp.id, sp.student_user_id, sp.verification_status, st.department_id, st.classroom_id
       FROM student_parents sp
       JOIN student_profiles st ON st.user_id = sp.student_user_id
       WHERE sp.id = ?
       LIMIT 1`,
      [id]
    );
    if (!relRows.length) {
      return sendError(res, 'ไม่พบรายการเชื่อมโยงผู้ปกครองที่ระบุ', 404);
    }

    const rel = relRows[0];
    if (!assertAdvisorStudentScope(req.user, rel)) {
      return sendError(res, 'คุณไม่มีสิทธิ์ยืนยันผู้ปกครองของนักเรียนนอกห้องเรียนหรือนอกแผนกของตน (BR-10)', 403);
    }

    if (status === 'VERIFIED' && rel.verification_status === 'REJECTED') {
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS cnt
         FROM student_parents
         WHERE student_user_id = ? AND verification_status IN ('PENDING_VERIFY', 'VERIFIED')`,
        [rel.student_user_id]
      );
      if (Number(countRows[0].cnt) >= 2) {
        return sendError(res, 'นักเรียนคนนี้มีผู้ปกครองครบจำนวนสูงสุด (2 บัญชี) แล้ว', 400);
      }
    }

    await pool.query(
      `UPDATE student_parents
       SET verification_status = ?, verified_by_user_id = ?, verified_at = NOW()
       WHERE id = ?`,
      [status, req.user.id, id]
    );

    return sendOk(res, { id, verification_status: status });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
