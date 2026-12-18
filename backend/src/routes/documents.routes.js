const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('../config/env');
const { pool } = require('../config/db');
const { sendError } = require('../utils/response');
const { authenticate } = require('../middleware/auth');
const { getAuthorizedApplication } = require('../utils/applicationAccess');
const { generatePdfBufferFromSnapshot } = require('../utils/pdfGenerator');

const router = express.Router();

function buildContentDisposition(documentNumber, isDownload) {
  const disposition = isDownload ? 'attachment' : 'inline';
  const rawName =
    String(documentNumber || 'document')
      .replace(/[\\/:*?"<>|\r\n]+/g, '-')
      .trim() || 'document';
  const asciiFallback =
    rawName
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/["\\]/g, '_')
      .trim() || 'document';
  return `${disposition}; filename="${asciiFallback}.pdf"; filename*=UTF-8''${encodeURIComponent(`${rawName}.pdf`)}`;
}

function resolveLocalUploadFile(pdfUrl) {
  if (!pdfUrl || config.storage.driver !== 'local') return null;
  const match = /\/uploads\/(.+?)(?:[?#]|$)/.exec(String(pdfUrl));
  if (!match) return null;

  let relKey = match[1].replace(/^\/+/, '');
  try {
    relKey = decodeURIComponent(relKey);
  } catch (_err) {
    // Keep original relative key if percent-decoding fails
  }

  const rootDir = path.resolve(config.storage.localUploadDir);
  const filePath = path.resolve(rootDir, relKey);
  if (!filePath.startsWith(rootDir + path.sep)) return null;
  return fs.existsSync(filePath) ? filePath : null;
}

router.get('/:id/pdf', authenticate, async (req, res, next) => {
  try {
    const docId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT id, application_id, document_type, document_number, snapshot_json, pdf_url, issued_at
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

    const isDownload = req.query.download === '1' || req.query.download === 'true';

    if (config.storage.driver === 'local') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', buildContentDisposition(doc.document_number, isDownload));
      res.setHeader('Cache-Control', 'private, no-store');

      const filePath = resolveLocalUploadFile(doc.pdf_url);
      if (filePath) {
        return fs.createReadStream(filePath).pipe(res);
      }

      const pdfBuffer = await generatePdfBufferFromSnapshot(doc, application);
      return res.send(pdfBuffer);
    }

    return res.redirect(doc.pdf_url);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
