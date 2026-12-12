const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool } = require('../config/db');
const { sendError } = require('../utils/response');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return sendError(res, 'กรุณาเข้าสู่ระบบก่อนใช้งาน', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendError(res, 'ไม่พบ Token สำหรับยืนยันตัวตน', 401);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (_err) {
      return sendError(res, 'Token ไม่ถูกต้องหรือหมดอายุแล้ว', 401);
    }

    const [rows] = await pool.query(
      `SELECT id, role, login_id, full_name, email, phone, signature_url, is_active, must_change_password
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [decoded.sub]
    );

    if (!rows.length || !rows[0].is_active) {
      return sendError(res, 'บัญชีผู้ใช้งานไม่มีอยู่ในระบบหรือถูกระงับ', 401);
    }

    const user = {
      id: Number(rows[0].id),
      role: rows[0].role,
      login_id: rows[0].login_id,
      full_name: rows[0].full_name,
      email: rows[0].email,
      phone: rows[0].phone,
      signature_url: rows[0].signature_url,
      must_change_password: Boolean(rows[0].must_change_password),
    };

    if (user.role === 'advisor') {
      const [advisorRows] = await pool.query(
        `SELECT ap.department_id,
                (
                  SELECT c.id
                  FROM classrooms c
                  JOIN academic_terms t ON t.id = c.academic_term_id
                  WHERE c.advisor_user_id = ap.user_id
                    AND t.is_current = 1
                  LIMIT 1
                ) AS classroom_id
         FROM advisor_profiles ap
         WHERE ap.user_id = ?
         LIMIT 1`,
        [user.id]
      );
      user.advisorScope = advisorRows.length
        ? {
            department_id: Number(advisorRows[0].department_id),
            classroom_id: advisorRows[0].classroom_id ? Number(advisorRows[0].classroom_id) : null,
          }
        : { department_id: null, classroom_id: null };
    } else if (user.role === 'student') {
      const [studentRows] = await pool.query(
        `SELECT student_code, department_id, classroom_id, resume_url, resume_filename
         FROM student_profiles
         WHERE user_id = ?
         LIMIT 1`,
        [user.id]
      );
      user.studentProfile = studentRows.length
        ? {
            student_code: studentRows[0].student_code,
            department_id: Number(studentRows[0].department_id),
            classroom_id: Number(studentRows[0].classroom_id),
            resume_url: studentRows[0].resume_url,
            resume_filename: studentRows[0].resume_filename,
          }
        : null;
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'กรุณาเข้าสู่ระบบก่อนใช้งาน', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, 'คุณไม่มีสิทธิ์เข้าถึงทรัพยากรนี้', 403);
    }
    return next();
  };
}

module.exports = {
  authenticate,
  requireRoles,
};
