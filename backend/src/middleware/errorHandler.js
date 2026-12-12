const multer = require('multer');
const { sendError } = require('../utils/response');

function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    return sendError(res, `เกิดข้อผิดพลาดในการอัปโหลดไฟล์: ${err.message}`, 400);
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    return sendError(res, 'ข้อมูลซ้ำกับที่มีอยู่แล้วในระบบ', 409);
  }

  if (err && (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2')) {
    return sendError(res, 'ข้อมูลอ้างอิงไม่ถูกต้องหรือยังถูกใช้งานอยู่', 400);
  }

  if (err && err.status) {
    return sendError(res, err.message || 'คำขอไม่ถูกต้อง', err.status, err.details);
  }

  console.error('[Unhandled Error]', err);
  return sendError(res, 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์', 500);
}

module.exports = errorHandler;
