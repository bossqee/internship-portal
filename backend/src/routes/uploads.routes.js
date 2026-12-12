const express = require('express');
const multer = require('multer');
const { pool } = require('../config/db');
const { saveFile, deleteFileByUrl } = require('../utils/storage');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1 * 1024 * 1024 },
});

function isPdfBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function detectImageExt(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return null;
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return '.png';
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return '.jpg';
  }
  return null;
}

function optionalSingleImage(req, res, next) {
  if (req.is('multipart/form-data')) {
    return uploadImage.single('file')(req, res, next);
  }
  return next();
}

router.post('/resume', authenticate, requireRoles('student'), uploadPdf.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 'กรุณาแนบไฟล์เรซูเม่ (PDF)', 400);
    }
    if (req.file.mimetype !== 'application/pdf' || !isPdfBuffer(req.file.buffer)) {
      return sendError(res, 'อนุญาตเฉพาะไฟล์ PDF ที่ถูกต้องเท่านั้น (ขนาดไม่เกิน 5 MB)', 400);
    }

    const saved = await saveFile('resumes', req.file.buffer, '.pdf');
    const originalName = req.file.originalname ? String(req.file.originalname).slice(0, 250) : 'resume.pdf';

    await pool.query(
      `UPDATE student_profiles SET resume_url = ?, resume_filename = ? WHERE user_id = ?`,
      [saved.url, originalName, req.user.id]
    );

    return sendOk(res, { url: saved.url, filename: originalName }, 201);
  } catch (err) {
    return next(err);
  }
});

router.delete('/resume', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT resume_url FROM student_profiles WHERE user_id = ? LIMIT 1`,
      [req.user.id]
    );
    if (!rows.length || !rows[0].resume_url) {
      return sendOk(res, { deleted: false, message: 'ยังไม่มีไฟล์เรซูเม่ในระบบ' });
    }

    const oldUrl = rows[0].resume_url;

    await pool.query(
      `UPDATE student_profiles SET resume_url = NULL, resume_filename = NULL WHERE user_id = ?`,
      [req.user.id]
    );

    const [refRows] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM applications WHERE resume_url_snapshot = ?`,
      [oldUrl]
    );
    if (Number(refRows[0]?.cnt || 0) === 0) {
      await deleteFileByUrl(oldUrl);
    }

    return sendOk(res, { deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/signature',
  authenticate,
  requireRoles('student', 'advisor', 'parent', 'company', 'dve_staff'),
  optionalSingleImage,
  async (req, res, next) => {
    try {
      let buffer = null;

      if (req.file) {
        buffer = req.file.buffer;
      } else if (req.body && req.body.dataUrl) {
        const match = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.dataUrl).trim());
        if (!match) {
          return sendError(res, 'รูปแบบข้อมูลลายเซ็นไม่ถูกต้อง (ต้องเป็น Base64 PNG/JPEG)', 400);
        }
        buffer = Buffer.from(match[2], 'base64');
        if (buffer.length > 1 * 1024 * 1024) {
          return sendError(res, 'ไฟล์ลายเซ็นต้องมีขนาดไม่เกิน 1 MB', 400);
        }
      } else {
        return sendError(res, 'กรุณาส่งไฟล์ลายเซ็นหรือภาพจาก Signature Canvas', 400);
      }

      const ext = detectImageExt(buffer);
      if (!ext) {
        return sendError(res, 'อนุญาตเฉพาะภาพลายเซ็นชนิด PNG หรือ JPEG เท่านั้น', 400);
      }

      const saved = await saveFile('signatures', buffer, ext);
      await pool.query(`UPDATE users SET signature_url = ? WHERE id = ?`, [saved.url, req.user.id]);

      return sendOk(res, { url: saved.url }, 201);
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
