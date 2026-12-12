const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

async function applyStudentProfileUpdate(targetUserId, body) {
  const profileUpdates = [];
  const profileParams = [];

  if (body.department_id !== undefined) {
    const deptId = Number(body.department_id);
    const [deptRows] = await pool.query(
      `SELECT id FROM departments WHERE id = ? AND is_active = 1 LIMIT 1`,
      [deptId]
    );
    if (!deptRows.length) {
      return { errorStatus: 400, errorMessage: 'ไม่พบสาขาวิชาที่เลือกหรือสาขาวิชาถูกปิดใช้งาน' };
    }
    profileUpdates.push('department_id = ?');
    profileParams.push(deptId);
  }

  if (body.age !== undefined) {
    if (body.age === null || body.age === '') {
      profileUpdates.push('age = NULL');
    } else {
      const ageNum = Number(body.age);
      if (!Number.isInteger(ageNum) || ageNum < 14 || ageNum > 60) {
        return { errorStatus: 400, errorMessage: 'อายุต้องเป็นตัวเลขระหว่าง 14 ถึง 60 ปี' };
      }
      profileUpdates.push('age = ?');
      profileParams.push(ageNum);
    }
  }

  if (body.grade_level !== undefined) {
    const grade = body.grade_level === null ? null : String(body.grade_level).trim();
    if (grade !== null && grade.length > 20) {
      return { errorStatus: 400, errorMessage: 'ชั้นปีต้องไม่เกิน 20 ตัวอักษร' };
    }
    profileUpdates.push('grade_level = ?');
    profileParams.push(grade || null);
  }

  if (body.gpa !== undefined) {
    const gpaNum = body.gpa === null || body.gpa === '' ? null : Number(body.gpa);
    if (gpaNum !== null && (Number.isNaN(gpaNum) || gpaNum < 0 || gpaNum > 4)) {
      return { errorStatus: 400, errorMessage: 'GPA ต้องอยู่ระหว่าง 0.00 ถึง 4.00' };
    }
    profileUpdates.push('gpa = ?');
    profileParams.push(gpaNum);
  }

  const textProfileFields = ['address', 'emergency_contact_name', 'emergency_contact_phone'];
  for (const f of textProfileFields) {
    if (body[f] !== undefined) {
      profileUpdates.push(`${f} = ?`);
      profileParams.push(body[f] === null ? null : String(body[f]).trim());
    }
  }

  const userUpdates = [];
  const userParams = [];
  if (body.full_name !== undefined) {
    const name = String(body.full_name || '').trim();
    if (!name) {
      return { errorStatus: 400, errorMessage: 'ชื่อ-นามสกุลต้องไม่เป็นค่าว่าง' };
    }
    userUpdates.push('full_name = ?');
    userParams.push(name);
  }
  if (body.phone !== undefined) {
    userUpdates.push('phone = ?');
    userParams.push(body.phone ? String(body.phone).trim() : null);
  }
  if (body.email !== undefined) {
    userUpdates.push('email = ?');
    userParams.push(body.email ? String(body.email).trim().toLowerCase() : null);
  }

  if (!profileUpdates.length && !userUpdates.length) {
    return { errorStatus: 400, errorMessage: 'ไม่มีข้อมูลสำหรับอัปเดต' };
  }

  await withTransaction(async (conn) => {
    if (userUpdates.length) {
      userParams.push(targetUserId);
      await conn.query(`UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`, userParams);
    }
    if (profileUpdates.length) {
      profileParams.push(targetUserId);
      await conn.query(`UPDATE student_profiles SET ${profileUpdates.join(', ')} WHERE user_id = ?`, profileParams);
    }
  });

  return { errorStatus: null, errorMessage: null };
}

router.get('/me', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id AS user_id, u.full_name, u.email, u.phone, u.signature_url,
              sp.student_code, sp.department_id, d.name_th AS department_name,
              sp.classroom_id, c.grade_level AS classroom_grade_level, c.room_name, c.advisor_user_id,
              COALESCE(sp.grade_level, c.grade_level) AS grade_level,
              sp.age,
              adv.full_name AS advisor_name,
              sp.gpa, sp.address, sp.emergency_contact_name, sp.emergency_contact_phone,
              sp.resume_url, sp.resume_filename, sp.updated_at
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       JOIN departments d ON d.id = sp.department_id
       JOIN classrooms c ON c.id = sp.classroom_id
       LEFT JOIN users adv ON adv.id = c.advisor_user_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id]
    );

    if (!rows.length) {
      return sendError(res, 'ไม่พบข้อมูลประวัตินักเรียน', 404);
    }

    const [parents] = await pool.query(
      `SELECT sp.id, sp.parent_user_id, u.full_name, u.phone, sp.relationship_type, sp.verification_status
       FROM student_parents sp
       JOIN users u ON u.id = sp.parent_user_id
       WHERE sp.student_user_id = ?
       ORDER BY sp.created_at DESC`,
      [req.user.id]
    );

    return sendOk(res, {
      ...rows[0],
      parents,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const { errorStatus, errorMessage } = await applyStudentProfileUpdate(req.user.id, req.body);
    if (errorStatus) {
      return sendError(res, errorMessage, errorStatus);
    }
    return sendOk(res, { updated: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/classroom', authenticate, requireRoles('advisor', 'admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'advisor') {
      if (!req.user.advisorScope || !req.user.advisorScope.classroom_id) {
        return sendOk(res, []);
      }
      conditions.push('sp.department_id = ?');
      params.push(req.user.advisorScope.department_id);
      conditions.push('sp.classroom_id = ?');
      params.push(req.user.advisorScope.classroom_id);
    } else {
      if (req.query.departmentId) {
        conditions.push('sp.department_id = ?');
        params.push(Number(req.query.departmentId));
      }
      if (req.query.classroomId) {
        conditions.push('sp.classroom_id = ?');
        params.push(Number(req.query.classroomId));
      }
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT u.id AS user_id, u.full_name, u.email, u.phone,
              sp.student_code, sp.department_id, d.name_th AS department_name,
              sp.classroom_id, c.room_name,
              COALESCE(sp.grade_level, c.grade_level) AS grade_level,
              sp.age, sp.gpa, sp.address,
              sp.emergency_contact_name, sp.emergency_contact_phone,
              sp.resume_url, sp.resume_filename, sp.updated_at
       FROM student_profiles sp
       JOIN users u ON u.id = sp.user_id
       JOIN departments d ON d.id = sp.department_id
       JOIN classrooms c ON c.id = sp.classroom_id
       ${whereClause}
       ORDER BY sp.student_code ASC`,
      params
    );

    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:userId', authenticate, requireRoles('advisor', 'admin'), async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.userId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return sendError(res, 'รหัสผู้ใช้นักเรียนไม่ถูกต้อง', 400);
    }

    const [stuRows] = await pool.query(
      `SELECT user_id, department_id, classroom_id FROM student_profiles WHERE user_id = ? LIMIT 1`,
      [targetUserId]
    );
    if (!stuRows.length) {
      return sendError(res, 'ไม่พบข้อมูลนักเรียนที่ระบุ', 404);
    }

    if (req.user.role === 'advisor') {
      const scope = req.user.advisorScope;
      if (
        !scope ||
        !scope.classroom_id ||
        Number(stuRows[0].department_id) !== Number(scope.department_id) ||
        Number(stuRows[0].classroom_id) !== Number(scope.classroom_id)
      ) {
        return sendError(res, 'คุณไม่มีสิทธิ์แก้ไขข้อมูลนักเรียนนอกห้องหรือนอกแผนกของตน (BR-10)', 403);
      }
    }

    const { errorStatus, errorMessage } = await applyStudentProfileUpdate(targetUserId, req.body);
    if (errorStatus) {
      return sendError(res, errorMessage, errorStatus);
    }
    return sendOk(res, { user_id: targetUserId, updated: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
