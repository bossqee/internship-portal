const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const { hashSecret, verifySecret } = require('../utils/crypto');
const { sendOk, sendError } = require('../utils/response');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { sendPushToUsers } = require('../utils/webPush');

const router = express.Router();

const ALLOWED_RELATIONSHIPS = ['บิดา', 'มารดา', 'ผู้ปกครอง'];

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || req.body.login_id || '').trim();
    const secret = String(req.body.secret || req.body.password || '');
    const expectedRole = req.body.role ? String(req.body.role).trim() : null;

    if (!identifier || !secret) {
      return sendError(res, 'กรุณาระบุชื่อผู้ใช้/รหัสนักศึกษา และรหัสผ่าน/เลขบัตรประชาชน', 400);
    }

    const sql =
      expectedRole === 'student'
        ? `SELECT id, role, login_id, email, phone, password_hash, full_name, signature_url,
                  is_active, must_change_password, failed_login_attempts, locked_until
           FROM users
           WHERE role = 'student' AND login_id = ?
           LIMIT 1`
        : `SELECT id, role, login_id, email, phone, password_hash, full_name, signature_url,
                  is_active, must_change_password, failed_login_attempts, locked_until
           FROM users
           WHERE login_id = ? OR email = ? OR phone = ?
           LIMIT 1`;

    const params = expectedRole === 'student' ? [identifier] : [identifier, identifier, identifier];
    const [rows] = await pool.query(sql, params);

    if (!rows.length) {
      return sendError(res, 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง', 401);
    }

    const user = rows[0];
    if (expectedRole && user.role !== expectedRole) {
      return sendError(res, 'บัญชีนี้ไม่ตรงกับประเภทผู้ใช้งานที่เลือก', 403);
    }

    if (!user.is_active) {
      return sendError(res, 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ', 403);
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return sendError(res, 'บัญชีถูกล็อกชั่วคราวเนื่องจากกรอกผิดเกินกำหนด กรุณาลองใหม่ในอีก 15 นาที', 423);
    }

    const isMatch = await verifySecret(secret, user.password_hash);
    if (!isMatch) {
      const nextAttempts = Number(user.failed_login_attempts || 0) + 1;
      if (nextAttempts >= 5) {
        await pool.query(
          `UPDATE users
           SET failed_login_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
           WHERE id = ?`,
          [nextAttempts, user.id]
        );
      } else {
        await pool.query(
          `UPDATE users SET failed_login_attempts = ? WHERE id = ?`,
          [nextAttempts, user.id]
        );
      }
      return sendError(res, 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง', 401);
    }

    await pool.query(
      `UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?`,
      [user.id]
    );

    const token = jwt.sign(
      { sub: Number(user.id), role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return sendOk(res, {
      token,
      user: {
        id: Number(user.id),
        role: user.role,
        login_id: user.login_id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        signature_url: user.signature_url,
        must_change_password: Boolean(user.must_change_password),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/register-parent', authLimiter, async (req, res, next) => {
  try {
    const inviteCode = String(req.body.invite_code || '').trim().toUpperCase();
    const fullName = String(req.body.full_name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = req.body.email ? String(req.body.email).trim().toLowerCase() : null;
    const password = String(req.body.password || '');
    const relationshipType = String(req.body.relationship_type || 'ผู้ปกครอง').trim();

    if (!inviteCode || inviteCode.length !== 8) {
      return sendError(res, 'รหัสเชิญต้องมี 8 หลัก', 400);
    }
    if (!fullName || !/^0\d{8,9}$/.test(phone)) {
      return sendError(res, 'กรุณากรอกชื่อ-นามสกุล และเบอร์มือถือที่ถูกต้อง', 400);
    }
    if (password.length < 8) {
      return sendError(res, 'รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร', 400);
    }
    if (!ALLOWED_RELATIONSHIPS.includes(relationshipType)) {
      return sendError(res, 'ความสัมพันธ์ต้องเป็น บิดา, มารดา หรือ ผู้ปกครอง', 400);
    }

    const passwordHash = await hashSecret(password);

    const result = await withTransaction(async (conn) => {
      const [inviteRows] = await conn.query(
        `SELECT id, student_user_id, expires_at, used_at
         FROM parent_invite_codes
         WHERE code = ?
         FOR UPDATE`,
        [inviteCode]
      );

      if (!inviteRows.length) {
        const err = new Error('ไม่พบรหัสเชิญนี้ในระบบ');
        err.status = 404;
        throw err;
      }

      const invite = inviteRows[0];
      if (invite.used_at) {
        const err = new Error('รหัสเชิญนี้ถูกใช้งานแล้ว');
        err.status = 400;
        throw err;
      }
      if (new Date(invite.expires_at).getTime() <= Date.now()) {
        const err = new Error('รหัสเชิญหมดอายุแล้ว กรุณาให้นักเรียนสร้างรหัสใหม่');
        err.status = 400;
        throw err;
      }

      const [studentRows] = await conn.query(
        `SELECT u.id, u.full_name, u.phone, u.email, sp.classroom_id
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
        [invite.student_user_id]
      );
      if (!studentRows.length) {
        const err = new Error('ไม่พบข้อมูลนักเรียนเจ้าของรหัสเชิญ');
        err.status = 404;
        throw err;
      }

      const student = studentRows[0];
      if ((student.phone && student.phone === phone) || (student.email && email && student.email.toLowerCase() === email)) {
        const err = new Error('ไม่อนุญาตให้ใช้เบอร์โทรหรืออีเมลซ้ำกับบัญชีนักเรียน');
        err.status = 400;
        throw err;
      }

      const [countRows] = await conn.query(
        `SELECT COUNT(*) AS cnt
         FROM student_parents
         WHERE student_user_id = ? AND verification_status IN ('PENDING_VERIFY', 'VERIFIED')`,
        [student.id]
      );
      if (Number(countRows[0].cnt) >= 2) {
        const err = new Error('นักเรียนคนนี้มีบัญชีผู้ปกครองครบจำนวนสูงสุด (2 บัญชี) แล้ว');
        err.status = 400;
        throw err;
      }

      const [userInsert] = await conn.query(
        `INSERT INTO users (role, login_id, email, phone, password_hash, full_name, is_active, must_change_password)
         VALUES ('parent', ?, ?, ?, ?, ?, 1, 0)`,
        [phone, email, phone, passwordHash, fullName]
      );
      const parentUserId = userInsert.insertId;

      const [relInsert] = await conn.query(
        `INSERT INTO student_parents (student_user_id, parent_user_id, relationship_type, verification_status)
         VALUES (?, ?, ?, 'PENDING_VERIFY')`,
        [student.id, parentUserId, relationshipType]
      );

      await conn.query(
        `UPDATE parent_invite_codes SET used_by_parent_id = ?, used_at = NOW() WHERE id = ?`,
        [parentUserId, invite.id]
      );

      const [classroomRows] = await conn.query(
        `SELECT advisor_user_id FROM classrooms WHERE id = ? LIMIT 1`,
        [student.classroom_id]
      );
      let advisorUserId = null;
      if (classroomRows.length && classroomRows[0].advisor_user_id) {
        advisorUserId = Number(classroomRows[0].advisor_user_id);
        await conn.query(
          `INSERT INTO notifications (user_id, title, message)
           VALUES (?, 'มีผู้ปกครองลงทะเบียนรอยืนยัน', ?)`,
          [
            advisorUserId,
            `ผู้ปกครอง ${fullName} (${phone}) ลงทะเบียนเชื่อมกับนักเรียน ${student.full_name} กรุณาตรวจสอบและยืนยัน`,
          ]
        );
      }

      return {
        parent_user_id: Number(parentUserId),
        student_parent_id: Number(relInsert.insertId),
        verification_status: 'PENDING_VERIFY',
        advisorUserId,
        studentFullName: student.full_name,
      };
    });

    if (result.advisorUserId) {
      setImmediate(() => {
        sendPushToUsers([result.advisorUserId], {
          title: 'มีผู้ปกครองลงทะเบียนรอยืนยัน',
          body: `ผู้ปกครอง ${fullName} (${phone}) ลงทะเบียนเชื่อมกับนักเรียน ${result.studentFullName} กรุณาตรวจสอบและยืนยัน`,
          url: '/advisor',
        }).catch(() => {});
      });
    }

    return sendOk(
      res,
      {
        parent_user_id: result.parent_user_id,
        student_parent_id: result.student_parent_id,
        verification_status: result.verification_status,
      },
      201
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/register-company', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const companyName = String(req.body.company_name || '').trim();
    const taxId = req.body.tax_id ? String(req.body.tax_id).trim() : null;
    const businessType = req.body.business_type ? String(req.body.business_type).trim() : null;
    const address = String(req.body.address || '').trim();
    const province = String(req.body.province || '').trim();
    const contactPerson = String(req.body.contact_person || '').trim();
    const contactPhone = String(req.body.contact_phone || '').trim();
    const fullName = String(req.body.full_name || contactPerson).trim();

    if (!email || password.length < 8 || !companyName || !address || !province || !contactPerson || !contactPhone) {
      return sendError(res, 'กรุณากรอกข้อมูลสถานประกอบการและรหัสผ่าน (อย่างน้อย 8 ตัวอักษร) ให้ครบถ้วน', 400);
    }

    const passwordHash = await hashSecret(password);

    const created = await withTransaction(async (conn) => {
      const [userInsert] = await conn.query(
        `INSERT INTO users (role, login_id, email, phone, password_hash, full_name, is_active, must_change_password)
         VALUES ('company', ?, ?, ?, ?, ?, 1, 0)`,
        [email, email, contactPhone, passwordHash, fullName]
      );
      const ownerUserId = userInsert.insertId;

      const [compInsert] = await conn.query(
        `INSERT INTO companies (
           owner_user_id, company_name, tax_id, business_type, address, province,
           contact_person, contact_phone, contact_email, is_verified
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [ownerUserId, companyName, taxId, businessType, address, province, contactPerson, contactPhone, email]
      );

      return {
        user_id: Number(ownerUserId),
        company_id: Number(compInsert.insertId),
        is_verified: false,
      };
    });

    return sendOk(res, created, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req, res) => {
  return sendOk(res, req.user);
});

router.patch('/change-password', authenticate, async (req, res, next) => {
  try {
    if (req.user.role === 'student') {
      return sendError(res, 'บัญชีนักเรียนเข้าสู่ระบบด้วยรหัสนักศึกษาและเลขบัตรประชาชน จึงไม่ใช้รหัสผ่านแยก', 403);
    }

    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');

    if (!currentPassword || newPassword.length < 8) {
      return sendError(res, 'กรุณาระบุรหัสผ่านเดิมและรหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)', 400);
    }

    const [rows] = await pool.query(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`, [req.user.id]);
    if (!rows.length) {
      return sendError(res, 'ไม่พบบัญชีผู้ใช้งาน', 404);
    }

    const ok = await verifySecret(currentPassword, rows[0].password_hash);
    if (!ok) {
      return sendError(res, 'รหัสผ่านเดิมไม่ถูกต้อง', 400);
    }

    const nextHash = await hashSecret(newPassword);
    await pool.query(
      `UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`,
      [nextHash, req.user.id]
    );

    return sendOk(res, { updated: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
