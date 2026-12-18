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

function formatDateOnly(val) {
  if (!val) return '-';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '-' : val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str) return '-';
  return str.length >= 10 ? str.slice(0, 10) : str;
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
    doc.fontSize(9).text('[ลงนามอิเล็กทรอนิกส์แล้ว]');
  } else {
    doc.fontSize(9).text('[ยังไม่มีลายเซ็น]');
  }
}

function renderDocumentBuffer(docData) {
  return renderPdfBuffer((doc) => {
    doc.fontSize(16).text('วิทยาลัยเทคนิคชลบุรี (งานอาชีวศึกษาระบบทวิภาคี)', { align: 'center' });
    doc.moveDown(0.2);
    doc.fontSize(14).text(docData.titleTh, { align: 'center' });
    doc.moveDown(0.6);

    doc.fontSize(11).text(`เลขที่เอกสาร: ${docData.docNumber}`);
    doc.text(`วันที่ออกเอกสาร: ${docData.issuedDate}`);
    doc.text(`รหัสคำขอฝึกงาน: #${docData.applicationId}`);
    doc.moveDown(0.5);

    doc.fontSize(12).text('ข้อมูลนักเรียน/นักศึกษา', { underline: true });
    doc.fontSize(11).text(`ชื่อ-นามสกุล: ${docData.studentName} (รหัส ${docData.studentCode})`);
    doc.text(
      `สาขาวิชา: ${docData.departmentName || '-'} | ห้องเรียน: ${docData.gradeLevel || ''} ${docData.roomName || ''}`
    );
    doc.text(
      `ผู้ติดต่อฉุกเฉิน: ${docData.emergencyContactName || '-'} (${docData.emergencyContactPhone || '-'})`
    );
    doc.text(`ที่อยู่ผู้ปกครอง: ${docData.parentAddress || '-'}`);
    doc.moveDown(0.5);

    doc.fontSize(12).text('ข้อมูลสถานประกอบการและระยะเวลาฝึกงาน', { underline: true });
    doc.fontSize(11).text(`สถานประกอบการ: ${docData.companyName || '-'}`);
    doc.text(`ตำแหน่งที่รับ: ${docData.postingTitle || '-'}`);
    doc.text(`สถานที่ปฏิบัติงาน: ${docData.workLocation || '-'}`);
    doc.text(`ระยะเวลาฝึกงาน: ${docData.startDate} ถึง ${docData.endDate}`);
    doc.moveDown(0.5);

    doc.fontSize(12).text('การลงนามรับรองอิเล็กทรอนิกส์', { underline: true });
    for (const s of docData.signers) {
      drawSignatureBlock(doc, s.label, s.name, s.url);
    }
  });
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

    const buffer = await renderDocumentBuffer({
      titleTh: tpl.titleTh,
      docNumber,
      issuedDate: formatDateOnly(issuedAtIso),
      applicationId: ctx.application.id,
      studentName: ctx.student.full_name,
      studentCode: ctx.student.student_code,
      departmentName: ctx.student.department_name,
      gradeLevel: ctx.student.grade_level,
      roomName: ctx.student.room_name,
      emergencyContactName: ctx.application.emergency_contact_name,
      emergencyContactPhone: ctx.application.emergency_contact_phone,
      parentAddress: ctx.application.parent_address,
      companyName: ctx.company.company_name,
      postingTitle: ctx.posting.title,
      workLocation: ctx.posting.work_location,
      startDate: formatDateOnly(ctx.application.internship_start_date),
      endDate: formatDateOnly(ctx.application.internship_end_date),
      signers,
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
          grade_level: ctx.student.grade_level || '',
          room_name: ctx.student.room_name || '',
        },
        emergency_contact_name: ctx.application.emergency_contact_name || '',
        emergency_contact_phone: ctx.application.emergency_contact_phone || '',
        parent_address: ctx.application.parent_address || '',
        company: {
          id: ctx.company.id,
          company_name: ctx.company.company_name,
          address: ctx.company.address,
        },
        posting_title: ctx.posting.title,
        work_location: ctx.posting.work_location || '',
        internship_start_date: formatDateOnly(ctx.application.internship_start_date),
        internship_end_date: formatDateOnly(ctx.application.internship_end_date),
        signers,
      }),
    });
  }

  return results;
}

function parseSnapshot(snapshotJson) {
  if (!snapshotJson) return {};
  if (typeof snapshotJson === 'object') return snapshotJson;
  try {
    const parsed = JSON.parse(String(snapshotJson));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    return {};
  }
}

/**
 * Regenerates a PDF buffer on the fly from stored snapshot_json + application row
 * when the local/ephemeral file on disk is no longer present.
 */
async function generatePdfBufferFromSnapshot(docRow, application = {}) {
  const snapshot = parseSnapshot(docRow?.snapshot_json);
  const docType = docRow?.document_type || snapshot.document_type;
  const tpl = DOCUMENT_TEMPLATES.find((item) => item.type === docType);

  const studentSnap = snapshot.student || {};
  const companySnap = snapshot.company || {};
  const signers = Array.isArray(snapshot.signers) ? snapshot.signers : [];

  return renderDocumentBuffer({
    titleTh: tpl ? tpl.titleTh : 'เอกสารฝึกงานออนไลน์',
    docNumber: docRow?.document_number || snapshot.document_number || '-',
    issuedDate: formatDateOnly(docRow?.issued_at || snapshot.issued_at),
    applicationId: docRow?.application_id || snapshot.application_id || application.id || '-',
    studentName: studentSnap.full_name || application.student_name || '-',
    studentCode: studentSnap.student_code || application.student_code || '-',
    departmentName: studentSnap.department_name || application.department_name || '-',
    gradeLevel: studentSnap.grade_level || application.grade_level || '',
    roomName: studentSnap.room_name || application.room_name || '',
    emergencyContactName: snapshot.emergency_contact_name || application.emergency_contact_name || '-',
    emergencyContactPhone: snapshot.emergency_contact_phone || application.emergency_contact_phone || '-',
    parentAddress: snapshot.parent_address || application.parent_address || '-',
    companyName: companySnap.company_name || application.company_name || '-',
    postingTitle: snapshot.posting_title || application.posting_title || '-',
    workLocation: snapshot.work_location || application.work_location || '-',
    startDate: formatDateOnly(snapshot.internship_start_date || application.internship_start_date),
    endDate: formatDateOnly(snapshot.internship_end_date || application.internship_end_date),
    signers,
  });
}

module.exports = {
  generateAllApplicationDocuments,
  generatePdfBufferFromSnapshot,
};
