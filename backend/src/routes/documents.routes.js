const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('../config/env');
const { pool } = require('../config/db');
const { sendError } = require('../utils/response');
const { authenticate } = require('../middleware/auth');
const { getAuthorizedApplication } = require('../utils/applicationAccess');

const router = express.Router();

router.get('/:id/pdf', authenticate, async (req, res, next) => {
  try {
    const docId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT id, application_id, document_type, document_number, pdf_url
       FROM online_documents
       WHERE id = ?
       LIMIT 1`,
      [docId]
    );
    if (!rows.length) {
      return sendError(res, 'ไม่พบเอกสารออนไลน์ที่ระบุ', 404);
    }

    const doc = rows[0];
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(doc.application_id, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }

    const prefix = `${config.storage.publicBaseUrl}/uploads/`;
    if (config.storage.driver === 'local' && String(doc.pdf_url).startsWith(prefix)) {
      const relKey = String(doc.pdf_url).slice(prefix.length).replace(/^\/+/, '');
      const filePath = path.resolve(config.storage.localUploadDir, relKey);
      const rootDir = path.resolve(config.storage.localUploadDir);
      if (filePath.startsWith(rootDir + path.sep) && fs.existsSync(filePath)) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${doc.document_number}.pdf"`);
        return fs.createReadStream(filePath).pipe(res);
      }
    }

    return res.redirect(doc.pdf_url);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
