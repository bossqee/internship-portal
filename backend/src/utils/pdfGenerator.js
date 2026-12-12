const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const config = require('../config/env');
const { saveFile } = require('./storage');

const FONT_CANDIDATES = [
  path.resolve(__dirname, '../../assets/fonts/Sarabun-Regular.ttf'),
  'C:\\Windows\\Fonts\\tahoma.ttf',
  'C:\\Windows\\Fonts\\LeelawUI.ttf',
  '/usr/share/fonts/truetype/tlwg/Garuda.ttf',
];

function resolveThaiFontPath() {
  for (const candidate of FONT_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveLocalSignaturePath(signatureUrl) {
  if (!signatureUrl || config.storage.driver !== 'local') return null;
  const prefix = `${config.storage.publicBaseUrl}/uploads/`;
  if (!String(signatureUrl).startsWith(prefix)) return null;
  const relKey = String(signatureUrl).slice(prefix.length).replace(/^\/+/, '');
  const resolved = path.resolve(config.storage.localUploadDir, relKey);
  const rootDir = path.resolve(config.storage.localUploadDir);
  if (!resolved.startsWith(rootDir + path.sep)) return null;
  return fs.existsSync(resolved) ? resolved : null;
}

function renderPdfBuffer(buildFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fontPath = resolveThaiFontPath();
    if (fontPath) {
      doc.font(fontPath);
    }

    try {
      buildFn(doc);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function drawSignatureBlock(doc, title, signerName, signatureUrl) {
  doc.moveDown(0.5);
  doc.fontSize(11).text(`${title}: ${signerName || '-'}`);
  const imgPath = resolveLocalSignaturePath(signatureUrl);
  if (imgPath) {
    try {
      doc.image(imgPath, { fit: [130, 44] });
      doc.moveDown(0.3);
    } catch (_err) {
      doc.fontSize(9).text('[ลงนามอิเล็กทรอนิกส์แล้ว]');
    }
  } else if (signatureUrl) {
    doc.fontSize(9).text(`[ลงนามอิเล็กทรอนิกส์แล้ว: ${signatureUrl}]`);
  } else {
    doc.fontSize(9).text('[ยังไม่มีลายเซ็น]');
  }
}

const DOCUMENT_TEMPLATES = [
  {
    type: 'REQUEST_FORM',
    titleTh: 'ใบคำร้องขอฝึกงาน / ฝึกอาชีพ (ออนไลน์)',
    numberPrefix: 'REQ',
    signers: (ctx) => [
      { label: 'ลายเซ็นนักเรียน/นักศึกษา', name: ctx.student.full_name, url: ctx.application.student_signature_url },
      { label: 'ลายเซ็นผู้ปกครอง', name: ctx.parent ? ctx.parent.full_name : 'ผู้ปกครองที่ยืนยันแล้ว', url: ctx.application.parent_signature_url },
      { label: 'ลายเซ็นครูที่ปรึกษา', name: ctx.advisor ? ctx.advisor.full_name : 'ครูที่ปรึกษาประจำห้อง', url: ctx.application.advisor_signature_url },
    ],
  },
  {
    type: 'CONTRACT',
    titleTh: 'สัญญาการฝึกงาน / ฝึกอาชีพ (ออนไลน์)',
    numberPrefix: 'CON',
    signers: (ctx) => [
      { label: 'ลายเซ็นนักเรียน/นักศึกษา', name: ctx.student.full_name, url: ctx.application.student_signature_url },
      { label: 'ลายเซ็นผู้ปกครอง', name: ctx.parent ? ctx.parent.full_name : 'ผู้ปกครองที่ยืนยันแล้ว', url: ctx.application.parent_signature_url },
      { label: 'ลายเซ็นผู้แทนสถานประกอบการ', name: ctx.company.contact_person, url: ctx.application.company_signature_url },
      { label: 'ลายเซ็นเจ้าหน้าที่ทวิภาคี', name: ctx.dveStaff.full_name, url: ctx.application.dve_signature_url },
    ],
  },
  {
    type: 'REFERRAL_LETTER',
    titleTh: 'หนังสือส่งตัวนักศึกษาฝึกงาน (ออนไลน์)',
    numberPrefix: 'REF',
    signers: (ctx) => [
      { label: 'ลายเซ็นเจ้าหน้าที่งานทวิภาคี', name: ctx.dveStaff.full_name, url: ctx.application.dve_signature_url },
    ],
  },
];

/**
 * Generates and stores the 3 required online internship PDFs outside of any DB transaction.
 */
async function generateAllApplicationDocuments(ctx) {
  const issuedAtIso = new Date().toISOString();
  const results = [];

  for (const tpl of DOCUMENT_TEMPLATES) {
    const docNumber =
      tpl.type === 'REFERRAL_LETTER' && ctx.referralDocNumber
        ? String(ctx.referralDocNumber).trim()
        : `${tpl.numberPrefix}-${ctx.application.id}-${Date.now().toString().slice(-6)}`;

    const signers = tpl.signers(ctx);

    const buffer = await renderPdfBuffer((doc) => {
      doc.fontSize(16).text('วิทยาลัยเทคนิคชลบุรี (งานอาชีวศึกษาระบบทวิภาคี)', { align: 'center' });
      doc.moveDown(0.2);
      doc.fontSize(14).text(tpl.titleTh, { align: 'center' });
      doc.moveDown(0.6);

      doc.fontSize(11).text(`เลขที่เอกสาร: ${docNumber}`);
      doc.text(`วันที่ออกเอกสาร: ${issuedAtIso.slice(0, 10)}`);
      doc.text(`รหัสคำขอฝึกงาน: #${ctx.application.id}`);
      doc.moveDown(0.5);

      doc.fontSize(12).text('ข้อมูลนักเรียน/นักศึกษา', { underline: true });
      doc.fontSize(11).text(`ชื่อ-นามสกุล: ${ctx.student.full_name} (รหัส ${ctx.student.student_code})`);
      doc.text(`สาขาวิชา: ${ctx.student.department_name || '-'} | ห้องเรียน: ${ctx.student.grade_level || ''} ${ctx.student.room_name || ''}`);
      doc.text(`ผู้ติดต่อฉุกเฉิน: ${ctx.application.emergency_contact_name} (${ctx.application.emergency_contact_phone})`);
      doc.text(`ที่อยู่ผู้ปกครอง: ${ctx.application.parent_address}`);
      doc.moveDown(0.5);

      doc.fontSize(12).text('ข้อมูลสถานประกอบการและระยะเวลาฝึกงาน', { underline: true });
      doc.fontSize(11).text(`สถานประกอบการ: ${ctx.company.company_name}`);
      doc.text(`ตำแหน่งที่รับ: ${ctx.posting.title}`);
      doc.text(`สถานที่ปฏิบัติงาน: ${ctx.posting.work_location}`);
      doc.text(`ระยะเวลาฝึกงาน: ${ctx.application.internship_start_date} ถึง ${ctx.application.internship_end_date}`);
      doc.moveDown(0.5);

      doc.fontSize(12).text('การลงนามรับรองอิเล็กทรอนิกส์', { underline: true });
      for (const s of signers) {
        drawSignatureBlock(doc, s.label, s.name, s.url);
      }
    });

    const saved = await saveFile('documents', buffer, '.pdf');
    results.push({
      document_type: tpl.type,
      document_number: docNumber,
      pdf_url: saved.url,
      snapshot_json: JSON.stringify({
        document_type: tpl.type,
        document_number: docNumber,
        issued_at: issuedAtIso,
        application_id: ctx.application.id,
        student: {
          user_id: ctx.student.user_id,
          student_code: ctx.student.student_code,
          full_name: ctx.student.full_name,
          department_name: ctx.student.department_name,
        },
        company: {
          id: ctx.company.id,
          company_name: ctx.company.company_name,
          address: ctx.company.address,
        },
        posting_title: ctx.posting.title,
        internship_start_date: ctx.application.internship_start_date,
        internship_end_date: ctx.application.internship_end_date,
        signers,
      }),
    });
  }

  return results;
}

module.exports = {
  generateAllApplicationDocuments,
};
