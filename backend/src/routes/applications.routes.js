const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { sendOk, sendError } = require('../utils/response');
const { authenticate, requireRoles } = require('../middleware/auth');
const { getAuthorizedApplication } = require('../utils/applicationAccess');
const { generateAllApplicationDocuments } = require('../utils/pdfGenerator');
const { sendPushToUsers } = require('../utils/webPush');

const router = express.Router();

const BASIC_EDITABLE_FIELDS = [
  'emergency_contact_name',
  'emergency_contact_phone',
  'parent_address',
  'internship_start_date',
  'internship_end_date',
  'student_note',
];

async function notifyUsers(conn, userIds, title, message, relatedApplicationId) {
  const uniqueIds = [...new Set(userIds.filter((id) => Number(id) > 0).map(Number))];
  for (const uid of uniqueIds) {
    await conn.query(
      `INSERT INTO notifications (user_id, title, message, related_application_id) VALUES (?, ?, ?, ?)`,
      [uid, title, message, relatedApplicationId]
    );
  }
  if (uniqueIds.length > 0) {
    const targetUrl = relatedApplicationId ? `/applications/${relatedApplicationId}` : '/';
    setImmediate(() => {
      sendPushToUsers(uniqueIds, { title, body: message, url: targetUrl }).catch(() => {});
    });
  }
}

async function getVerifiedParentIds(conn, studentUserId) {
  const [rows] = await conn.query(
    `SELECT parent_user_id FROM student_parents WHERE student_user_id = ? AND verification_status = 'VERIFIED'`,
    [studentUserId]
  );
  return rows.map((r) => Number(r.parent_user_id));
}

function deriveOverallStatus({ advisor_status, parent_status, company_status, dve_status }) {
  if (advisor_status === 'REJECTED' || parent_status === 'REJECTED') return 'REJECTED';
  if (advisor_status === 'REVISION_REQUESTED' || parent_status === 'REVISION_REQUESTED') return 'REVISION_REQUESTED';
  if (advisor_status !== 'APPROVED' || parent_status !== 'APPROVED') return 'PENDING_ADVISOR_PARENT';
  if (company_status === 'REJECTED') return 'REJECTED';
  if (company_status !== 'APPROVED') return 'PENDING_COMPANY';
  if (dve_status === 'REJECTED') return 'REJECTED';
  if (dve_status === 'REVISION_REQUESTED') return 'REVISION_REQUESTED';
  if (dve_status === 'APPROVED') return 'APPROVED_COMPLETED';
  return 'PENDING_DVE';
}

async function ensureBr01QuotaWhenReopening(conn, application) {
  const [activeRows] = await conn.query(
    `SELECT COUNT(*) AS cnt
     FROM applications
     WHERE student_user_id = ?
       AND academic_term_id = ?
       AND id <> ?
       AND status IN ('DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED', 'PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED')`,
    [application.student_user_id, application.academic_term_id, application.id]
  );
  if (Number(activeRows[0].cnt) >= 1) {
    const err = new Error('ไม่สามารถเปลี่ยนผลเป็นอนุมัติได้ เนื่องจากนักเรียนมีคำขอที่กำลังดำเนินการอยู่แล้ว 1 แห่ง (BR-01)');
    err.status = 400;
    throw err;
  }
}

async function handleStage1Decision({ req, res, next, stageRole }) {
  try {
    const appId = Number(req.params.id);
    const decision = String(req.body.decision || '').trim().toUpperCase();
    const comment = req.body.comment ? String(req.body.comment).trim() : '';

    if (!['APPROVE', 'REQUEST_REVISION', 'REJECT'].includes(decision)) {
      return sendError(res, 'decision ต้องเป็น APPROVE, REQUEST_REVISION หรือ REJECT', 400);
    }

    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (application.is_locked || ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(application.status)) {
      return sendError(res, 'ไม่สามารถแก้ไขผลการพิจารณาได้เนื่องจากคำขอถูกล็อกหรือสิ้นสุดแล้ว', 400);
    }

    const signatureUrl = req.body.signature_url ? String(req.body.signature_url).trim() : req.user.signature_url;
    if (decision === 'APPROVE' && !signatureUrl) {
      return sendError(res, 'กรุณาแนบลายเซ็นออนไลน์ก่อนกดอนุมัติ', 400);
    }
    if ((decision === 'REQUEST_REVISION' || decision === 'REJECT') && !comment) {
      return sendError(res, 'กรุณาระบุเหตุผลหรือรายละเอียดที่ต้องการให้แก้ไข', 400);
    }

    const statusCol = stageRole === 'advisor' ? 'advisor_status' : 'parent_status';
    const sigCol = stageRole === 'advisor' ? 'advisor_signature_url' : 'parent_signature_url';
    const actorLabel = stageRole === 'advisor' ? 'ครูที่ปรึกษา' : 'ผู้ปกครอง';

    const outcome = await withTransaction(async (conn) => {
      const [lockedRows] = await conn.query(
        `SELECT status, advisor_status, parent_status, company_status, dve_status, rejection_or_revision_reason, is_locked
         FROM applications WHERE id = ? FOR UPDATE`,
        [appId]
      );
      if (
        !lockedRows.length ||
        lockedRows[0].is_locked ||
        ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(lockedRows[0].status)
      ) {
        const err = new Error('สถานะคำขอเปลี่ยนแปลงไปแล้ว กรุณารีเฟรชหน้าจอ');
        err.status = 409;
        throw err;
      }

      const prevActorStatus = lockedRows[0][statusCol];
      const nextActorStatus =
        decision === 'APPROVE' ? 'APPROVED' : decision === 'REQUEST_REVISION' ? 'REVISION_REQUESTED' : 'REJECTED';

      const nextAdvisorStatus = stageRole === 'advisor' ? nextActorStatus : lockedRows[0].advisor_status;
      const nextParentStatus = stageRole === 'parent' ? nextActorStatus : lockedRows[0].parent_status;
      const nextCompanyStatus = nextActorStatus === 'APPROVED' ? lockedRows[0].company_status : 'PENDING';
      const nextDveStatus = nextActorStatus === 'APPROVED' ? lockedRows[0].dve_status : 'PENDING';

      const nextAppStatus = deriveOverallStatus({
        advisor_status: nextAdvisorStatus,
        parent_status: nextParentStatus,
        company_status: nextCompanyStatus,
        dve_status: nextDveStatus,
      });

      if (lockedRows[0].status === 'REJECTED' && nextAppStatus !== 'REJECTED') {
        await ensureBr01QuotaWhenReopening(conn, application);
      }

      const nextReason =
        decision === 'APPROVE' && nextAppStatus !== 'REJECTED' && nextAppStatus !== 'REVISION_REQUESTED'
          ? null
          : comment || lockedRows[0].rejection_or_revision_reason;

      await conn.query(
        `UPDATE applications
         SET ${statusCol} = ?,
             ${sigCol} = COALESCE(?, ${sigCol}),
             company_status = ?,
             dve_status = ?,
             status = ?,
             rejection_or_revision_reason = ?
         WHERE id = ?`,
        [
          nextActorStatus,
          decision === 'APPROVE' ? signatureUrl : null,
          nextCompanyStatus,
          nextDveStatus,
          nextAppStatus,
          nextReason,
          appId,
        ]
      );

      const actionType =
        decision === 'APPROVE' ? 'APPROVE' : decision === 'REQUEST_REVISION' ? 'REQUEST_REVISION' : 'REJECT';
      const baseComment = comment || `${actorLabel}อนุมัติคำขอ`;
      const auditComment =
        prevActorStatus !== 'PENDING'
          ? `[แก้ไขผลการพิจารณา: ${prevActorStatus} -> ${nextActorStatus}] ${baseComment}`
          : baseComment;

      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [appId, req.user.id, req.user.role, actionType, auditComment, req.ip]
      );

      if (nextAppStatus === 'PENDING_COMPANY') {
        await notifyUsers(
          conn,
          [application.company_owner_user_id],
          'มีผู้สมัครฝึกงานใหม่รอการพิจารณา',
          `นักเรียน ${application.student_name} (${application.student_code}) ผ่านการอนุมัติจากครูที่ปรึกษาและผู้ปกครองแล้ว`,
          appId
        );
        await notifyUsers(
          conn,
          [application.student_user_id],
          'คำขอฝึกงานผ่านด่านที่ 1 แล้ว',
          `คำขอ #${appId} (${application.company_name}) ผ่านครูที่ปรึกษาและผู้ปกครองแล้ว กำลังรอสถานประกอบการพิจารณา`,
          appId
        );
      } else if (nextAppStatus === 'REVISION_REQUESTED' || nextAppStatus === 'REJECTED') {
        await notifyUsers(
          conn,
          [application.student_user_id],
          nextAppStatus === 'REVISION_REQUESTED' ? 'คำขอฝึกงานถูกส่งกลับแก้ไข' : 'คำขอฝึกงานไม่ผ่านการอนุมัติ',
          `${actorLabel}: ${comment}`,
          appId
        );
      }

      return { id: appId, status: nextAppStatus, [statusCol]: nextActorStatus };
    });

    return sendOk(res, outcome);
  } catch (err) {
    return next(err);
  }
}

router.post('/', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const postingId = Number(req.body.posting_id);
    const startDate = String(req.body.internship_start_date || '').trim();
    const endDate = String(req.body.internship_end_date || '').trim();
    const emergencyName = String(req.body.emergency_contact_name || '').trim();
    const emergencyPhone = String(req.body.emergency_contact_phone || '').trim();
    const parentAddress = String(req.body.parent_address || '').trim();
    const studentNote = req.body.student_note ? String(req.body.student_note).trim() : null;

    if (!postingId || !startDate || !endDate || !emergencyName || !emergencyPhone || !parentAddress) {
      return sendError(res, 'กรุณากรอกข้อมูลคำขอฝึกงานให้ครบถ้วน', 400);
    }

    const [stuRows] = await pool.query(
      `SELECT sp.resume_url, sp.department_id, sp.classroom_id, u.signature_url, u.full_name, c.advisor_user_id
       FROM student_profiles sp
       JOIN users u ON u.id = sp.user_id
       JOIN classrooms c ON c.id = sp.classroom_id
       WHERE sp.user_id = ?
       LIMIT 1`,
      [req.user.id]
    );
    if (!stuRows.length) {
      return sendError(res, 'ไม่พบข้อมูลประวัตินักเรียน', 404);
    }

    const stu = stuRows[0];
    const resumeUrl = req.body.resume_url ? String(req.body.resume_url).trim() : stu.resume_url;
    const signatureUrl = req.body.signature_url ? String(req.body.signature_url).trim() : stu.signature_url;

    if (!resumeUrl) {
      return sendError(res, 'กรุณาอัปโหลดไฟล์เรซูเม่ (PDF) ก่อนส่งคำขอฝึกงาน', 400);
    }
    if (!signatureUrl) {
      return sendError(res, 'กรุณาแนบลายเซ็นนักเรียนก่อนส่งคำขอฝึกงาน', 400);
    }

    const created = await withTransaction(async (conn) => {
      const [postRows] = await conn.query(
        `SELECT p.id, p.academic_term_id, p.slots, p.filled_slots, p.status, c.is_verified, c.company_name
         FROM internship_postings p
         JOIN companies c ON c.id = p.company_id
         WHERE p.id = ?
         LIMIT 1`,
        [postingId]
      );
      if (!postRows.length || !postRows[0].is_verified || postRows[0].status !== 'OPEN') {
        const err = new Error('ประกาศรับสมัครฝึกงานนี้ปิดรับแล้วหรือยังไม่เปิดใช้งาน');
        err.status = 400;
        throw err;
      }

      const posting = postRows[0];
      if (Number(posting.filled_slots) >= Number(posting.slots)) {
        const err = new Error('ประกาศนี้รับนักศึกษาฝึกงานครบจำนวนแล้ว');
        err.status = 400;
        throw err;
      }

      const [activeRows] = await conn.query(
        `SELECT COUNT(*) AS cnt
         FROM applications
         WHERE student_user_id = ?
           AND academic_term_id = ?
           AND status IN ('DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED', 'PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED')`,
        [req.user.id, posting.academic_term_id]
      );
      if (Number(activeRows[0].cnt) >= 1) {
        const err = new Error('คุณมีคำขอฝึกงานที่กำลังดำเนินการอยู่แล้ว 1 แห่ง (ยื่นได้ไม่จำกัดครั้ง แต่ยื่นค้างได้ทีละ 1 บริษัท)');
        err.status = 400;
        throw err;
      }

      const [appInsert] = await conn.query(
        `INSERT INTO applications (
           student_user_id, posting_id, academic_term_id, status,
           advisor_status, parent_status, company_status, dve_status,
           internship_start_date, internship_end_date,
           emergency_contact_name, emergency_contact_phone, parent_address, student_note,
           resume_url_snapshot, student_signature_url, submitted_at
         ) VALUES (?, ?, ?, 'PENDING_ADVISOR_PARENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          req.user.id,
          postingId,
          posting.academic_term_id,
          startDate,
          endDate,
          emergencyName,
          emergencyPhone,
          parentAddress,
          studentNote,
          resumeUrl,
          signatureUrl,
        ]
      );

      const appId = Number(appInsert.insertId);
      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, 'student', 'SUBMIT', 'ส่งคำขอฝึกงานใหม่', ?)`,
        [appId, req.user.id, req.ip]
      );

      const parentIds = await getVerifiedParentIds(conn, req.user.id);
      await notifyUsers(
        conn,
        [stu.advisor_user_id, ...parentIds],
        'มีคำขอฝึกงานใหม่รอตรวจสอบ',
        `นักเรียน ${stu.full_name} ส่งคำขอฝึกงานที่ ${posting.company_name} กรุณาตรวจสอบและอนุมัติ`,
        appId
      );

      return { id: appId, status: 'PENDING_ADVISOR_PARENT' };
    });

    return sendOk(res, created, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'student') {
      conditions.push('a.student_user_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'advisor') {
      if (!req.user.advisorScope || !req.user.advisorScope.classroom_id) {
        return sendOk(res, []);
      }
      conditions.push('sp.department_id = ?');
      params.push(req.user.advisorScope.department_id);
      conditions.push('sp.classroom_id = ?');
      params.push(req.user.advisorScope.classroom_id);
    } else if (req.user.role === 'parent') {
      conditions.push(
        `EXISTS (
           SELECT 1 FROM student_parents spr
           WHERE spr.student_user_id = a.student_user_id
             AND spr.parent_user_id = ?
             AND spr.verification_status = 'VERIFIED'
         )`
      );
      params.push(req.user.id);
    } else if (req.user.role === 'company') {
      conditions.push('c.owner_user_id = ?');
      params.push(req.user.id);
      conditions.push(
        `(a.company_status <> 'PENDING'
          OR a.status IN ('PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED'))`
      );
    }

    if (req.query.status) {
      conditions.push('a.status = ?');
      params.push(String(req.query.status).trim());
    }
    if (req.query.termId) {
      conditions.push('a.academic_term_id = ?');
      params.push(Number(req.query.termId));
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT a.id, a.student_user_id, stu.full_name AS student_name, sp.student_code,
              d.name_th AS department_name, cl.grade_level, cl.room_name,
              a.posting_id, p.title AS posting_title, c.company_name,
              a.academic_term_id, t.academic_year, t.semester,
              a.status, a.advisor_status, a.parent_status, a.company_status, a.dve_status,
              a.internship_start_date, a.internship_end_date, a.is_locked, a.submitted_at, a.updated_at
       FROM applications a
       JOIN users stu ON stu.id = a.student_user_id
       JOIN student_profiles sp ON sp.user_id = a.student_user_id
       JOIN departments d ON d.id = sp.department_id
       JOIN classrooms cl ON cl.id = sp.classroom_id
       JOIN internship_postings p ON p.id = a.posting_id
       JOIN companies c ON c.id = p.company_id
       JOIN academic_terms t ON t.id = a.academic_term_id
       ${whereClause}
       ORDER BY a.updated_at DESC`,
      params
    );

    return sendOk(res, rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }

    const [auditLogs] = await pool.query(
      `SELECT l.id, l.actor_user_id, u.full_name AS actor_name, l.actor_role,
              l.action_type, l.changed_fields_json, l.comment, l.created_at
       FROM application_audit_logs l
       JOIN users u ON u.id = l.actor_user_id
       WHERE l.application_id = ?
       ORDER BY l.created_at DESC`,
      [appId]
    );

    const [documents] = await pool.query(
      `SELECT id, document_type, document_number, pdf_url, issued_at
       FROM online_documents
       WHERE application_id = ?
       ORDER BY id ASC`,
      [appId]
    );

    const [parents] = await pool.query(
      `SELECT sp.parent_user_id, u.full_name, u.phone, sp.relationship_type, sp.verification_status
       FROM student_parents sp
       JOIN users u ON u.id = sp.parent_user_id
       WHERE sp.student_user_id = ? AND sp.verification_status = 'VERIFIED'`,
      [application.student_user_id]
    );

    return sendOk(res, {
      ...application,
      verified_parents: parents,
      audit_logs: auditLogs,
      documents,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/basic-info', authenticate, requireRoles('student', 'advisor', 'parent'), async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (application.is_locked || ['APPROVED_COMPLETED', 'CANCELLED'].includes(application.status)) {
      return sendError(res, 'ไม่สามารถแก้ไขคำขอที่ถูกล็อกหรือเสร็จสิ้นแล้วได้', 400);
    }

    const updates = [];
    const params = [];
    const changedFields = {};

    for (const field of BASIC_EDITABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        const nextVal = req.body[field] === null ? null : String(req.body[field]).trim();
        const prevVal = application[field] === null ? null : String(application[field]);
        if (nextVal !== prevVal) {
          updates.push(`${field} = ?`);
          params.push(nextVal);
          changedFields[field] = { from: prevVal, to: nextVal };
        }
      }
    }

    if (!updates.length) {
      return sendError(res, 'ไม่มีข้อมูลเบื้องต้นที่เปลี่ยนแปลง', 400);
    }

    await withTransaction(async (conn) => {
      params.push(appId);
      await conn.query(`UPDATE applications SET ${updates.join(', ')} WHERE id = ?`, params);
      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, changed_fields_json, comment, ip_address)
         VALUES (?, ?, ?, 'EDIT_BASIC', ?, ?, ?)`,
        [
          appId,
          req.user.id,
          req.user.role,
          JSON.stringify(changedFields),
          req.body.comment ? String(req.body.comment).trim() : 'แก้ไขข้อมูลเบื้องต้น',
          req.ip,
        ]
      );
    });

    return sendOk(res, { id: appId, changed_fields: changedFields });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/resubmit', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (application.is_locked || application.status !== 'REVISION_REQUESTED') {
      return sendError(res, 'ส่งคำขอใหม่ได้เฉพาะคำขอที่อยู่ในสถานะส่งกลับแก้ไข (REVISION_REQUESTED) เท่านั้น', 400);
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE applications
         SET status = 'PENDING_ADVISOR_PARENT',
             advisor_status = 'PENDING',
             parent_status = 'PENDING',
             company_status = 'PENDING',
             dve_status = 'PENDING',
             rejection_or_revision_reason = NULL,
             submitted_at = NOW()
         WHERE id = ?`,
        [appId]
      );

      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, 'student', 'SUBMIT', 'นักเรียนแก้ไขข้อมูลและส่งคำขอใหม่', ?)`,
        [appId, req.user.id, req.ip]
      );

      const parentIds = await getVerifiedParentIds(conn, application.student_user_id);
      await notifyUsers(
        conn,
        [application.advisor_user_id, ...parentIds],
        'นักเรียนส่งคำขอที่แก้ไขแล้วกลับมาใหม่',
        `คำขอ #${appId} ของ ${application.student_name} ถูกแก้ไขและส่งกลับมาให้ตรวจสอบอีกครั้ง`,
        appId
      );
    });

    return sendOk(res, { id: appId, status: 'PENDING_ADVISOR_PARENT' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/cancel', authenticate, requireRoles('student'), async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (application.is_locked || !['DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED'].includes(application.status)) {
      return sendError(res, 'สามารถยกเลิกคำขอได้เฉพาะก่อนสถานประกอบการตอบรับเท่านั้น (BR-02)', 400);
    }

    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE applications SET status = 'CANCELLED', rejection_or_revision_reason = 'นักเรียนยกเลิกคำขอด้วยตนเอง' WHERE id = ?`,
        [appId]
      );
      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, 'student', 'CANCEL', 'นักเรียนยกเลิกคำขอ', ?)`,
        [appId, req.user.id, req.ip]
      );
    });

    return sendOk(res, { id: appId, status: 'CANCELLED' });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/advisor-decision', authenticate, requireRoles('advisor'), (req, res, next) =>
  handleStage1Decision({ req, res, next, stageRole: 'advisor' })
);

router.post('/:id/parent-decision', authenticate, requireRoles('parent'), (req, res, next) =>
  handleStage1Decision({ req, res, next, stageRole: 'parent' })
);

router.post('/:id/company-decision', authenticate, requireRoles('company'), async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const decision = String(req.body.decision || '').trim().toUpperCase();
    const comment = req.body.comment ? String(req.body.comment).trim() : '';

    if (!['APPROVE', 'REJECT'].includes(decision)) {
      return sendError(res, 'decision สำหรับสถานประกอบการต้องเป็น APPROVE หรือ REJECT', 400);
    }

    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (
      application.is_locked ||
      ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(application.status) ||
      application.advisor_status !== 'APPROVED' ||
      application.parent_status !== 'APPROVED'
    ) {
      return sendError(res, 'ไม่สามารถแก้ไขผลการพิจารณาได้ คำขอต้องผ่านด่านที่ 1 และยังไม่ถูกล็อกเอกสาร', 400);
    }

    const signatureUrl = req.body.signature_url ? String(req.body.signature_url).trim() : req.user.signature_url;
    if (decision === 'APPROVE' && !signatureUrl) {
      return sendError(res, 'กรุณาแนบลายเซ็นสถานประกอบการก่อนกดตอบรับ', 400);
    }
    if (decision === 'REJECT' && !comment) {
      return sendError(res, 'กรุณาระบุเหตุผลในการปฏิเสธ', 400);
    }

    const outcome = await withTransaction(async (conn) => {
      const [lockedRows] = await conn.query(
        `SELECT status, advisor_status, parent_status, company_status, is_locked
         FROM applications WHERE id = ? FOR UPDATE`,
        [appId]
      );
      if (
        !lockedRows.length ||
        lockedRows[0].is_locked ||
        ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(lockedRows[0].status) ||
        lockedRows[0].advisor_status !== 'APPROVED' ||
        lockedRows[0].parent_status !== 'APPROVED'
      ) {
        const err = new Error('สถานะคำขอเปลี่ยนแปลงไปแล้ว');
        err.status = 409;
        throw err;
      }

      const prevCompStatus = lockedRows[0].company_status;
      const nextCompStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      const nextStatus = deriveOverallStatus({
        advisor_status: lockedRows[0].advisor_status,
        parent_status: lockedRows[0].parent_status,
        company_status: nextCompStatus,
        dve_status: 'PENDING',
      });

      if (lockedRows[0].status === 'REJECTED' && nextStatus !== 'REJECTED') {
        await ensureBr01QuotaWhenReopening(conn, application);
      }

      await conn.query(
        `UPDATE applications
         SET company_status = ?,
             dve_status = 'PENDING',
             company_signature_url = COALESCE(?, company_signature_url),
             status = ?,
             rejection_or_revision_reason = ?
         WHERE id = ?`,
        [
          nextCompStatus,
          decision === 'APPROVE' ? signatureUrl : null,
          nextStatus,
          decision === 'APPROVE' ? null : comment,
          appId,
        ]
      );

      const baseComment = comment || 'สถานประกอบการตอบรับเข้าฝึกงาน';
      const auditComment =
        prevCompStatus !== 'PENDING'
          ? `[แก้ไขผลการพิจารณา: ${prevCompStatus} -> ${nextCompStatus}] ${baseComment}`
          : baseComment;

      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, 'company', ?, ?, ?)`,
        [appId, req.user.id, decision === 'APPROVE' ? 'APPROVE' : 'REJECT', auditComment, req.ip]
      );

      if (nextStatus === 'PENDING_DVE') {
        const [dveRows] = await conn.query(`SELECT id FROM users WHERE role = 'dve_staff' AND is_active = 1`);
        await notifyUsers(
          conn,
          [application.student_user_id, ...dveRows.map((d) => d.id)],
          'สถานประกอบการตอบรับเข้าฝึกงานแล้ว',
          `บริษัท ${application.company_name} ตอบรับ ${application.student_name} แล้ว รอเจ้าหน้าที่ทวิภาคีอนุมัติและออกเอกสารออนไลน์`,
          appId
        );
      } else {
        await notifyUsers(
          conn,
          [application.student_user_id, application.advisor_user_id],
          'สถานประกอบการไม่ได้ตอบรับคำขอ',
          `บริษัท ${application.company_name}: ${comment}`,
          appId
        );
      }

      return { id: appId, status: nextStatus, company_status: nextCompStatus };
    });

    return sendOk(res, outcome);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/dve-decision', authenticate, requireRoles('dve_staff'), async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const decision = String(req.body.decision || '').trim().toUpperCase();
    const comment = req.body.comment ? String(req.body.comment).trim() : '';
    const referralDocNumber = req.body.referral_document_number ? String(req.body.referral_document_number).trim() : null;

    if (!['APPROVE', 'REQUEST_REVISION', 'REJECT'].includes(decision)) {
      return sendError(res, 'decision สำหรับเจ้าหน้าที่ทวิภาคีต้องเป็น APPROVE, REQUEST_REVISION หรือ REJECT', 400);
    }

    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }
    if (
      application.is_locked ||
      ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(application.status) ||
      application.company_status !== 'APPROVED'
    ) {
      return sendError(res, 'ไม่สามารถพิจารณาได้ คำขอต้องผ่านสถานประกอบการและยังไม่ถูกล็อกเอกสาร', 400);
    }

    if (decision !== 'APPROVE') {
      if (!comment) {
        return sendError(res, 'กรุณาระบุเหตุผลในการส่งกลับแก้ไขหรือไม่อนุมัติ', 400);
      }
      const nextStatus = decision === 'REQUEST_REVISION' ? 'REVISION_REQUESTED' : 'REJECTED';
      const nextDveStatus = decision === 'REQUEST_REVISION' ? 'REVISION_REQUESTED' : 'REJECTED';

      await withTransaction(async (conn) => {
        await conn.query(
          `UPDATE applications SET status = ?, dve_status = ?, rejection_or_revision_reason = ? WHERE id = ?`,
          [nextStatus, nextDveStatus, comment, appId]
        );
        await conn.query(
          `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
           VALUES (?, ?, 'dve_staff', ?, ?, ?)`,
          [appId, req.user.id, decision === 'REQUEST_REVISION' ? 'REQUEST_REVISION' : 'REJECT', comment, req.ip]
        );
        await notifyUsers(
          conn,
          [application.student_user_id, application.advisor_user_id],
          decision === 'REQUEST_REVISION' ? 'ทวิภาคีส่งคำขอกลับแก้ไข' : 'ทวิภาคีไม่อนุมัติคำขอฝึกงาน',
          `เจ้าหน้าที่ทวิภาคี: ${comment}`,
          appId
        );
      });

      return sendOk(res, { id: appId, status: nextStatus, dve_status: nextDveStatus });
    }

    const signatureUrl = req.body.signature_url ? String(req.body.signature_url).trim() : req.user.signature_url;
    if (!signatureUrl) {
      return sendError(res, 'กรุณาแนบลายเซ็นเจ้าหน้าที่ทวิภาคีก่อนออกเอกสารออนไลน์', 400);
    }

    const [parentRows] = await pool.query(
      `SELECT u.full_name
       FROM student_parents sp
       JOIN users u ON u.id = sp.parent_user_id
       WHERE sp.student_user_id = ? AND sp.verification_status = 'VERIFIED'
       ORDER BY sp.id ASC
       LIMIT 1`,
      [application.student_user_id]
    );

    // Generate and persist PDF files outside DB transaction (mysql/SKILL.md: do I/O outside transactions)
    const generatedDocs = await generateAllApplicationDocuments({
      application: { ...application, dve_signature_url: signatureUrl },
      student: {
        user_id: application.student_user_id,
        student_code: application.student_code,
        full_name: application.student_name,
        department_name: application.department_name,
        grade_level: application.grade_level,
        room_name: application.room_name,
      },
      advisor: { full_name: application.advisor_name },
      parent: parentRows.length ? parentRows[0] : null,
      company: {
        id: application.company_id,
        company_name: application.company_name,
        address: application.company_address,
        contact_person: application.contact_person,
      },
      posting: {
        title: application.posting_title,
        work_location: application.work_location,
      },
      dveStaff: { full_name: req.user.full_name },
      referralDocNumber,
    });

    const completed = await withTransaction(async (conn) => {
      // Lock in consistent order: internship_postings -> applications
      const [postRows] = await conn.query(
        `SELECT id, slots, filled_slots, status FROM internship_postings WHERE id = ? FOR UPDATE`,
        [application.posting_id]
      );
      if (!postRows.length || Number(postRows[0].filled_slots) >= Number(postRows[0].slots)) {
        const err = new Error('ประกาศนี้รับนักศึกษาฝึกงานครบจำนวนแล้ว (BR-05)');
        err.status = 409;
        throw err;
      }

      const [appRows] = await conn.query(
        `SELECT id, status, company_status, is_locked FROM applications WHERE id = ? FOR UPDATE`,
        [appId]
      );
      if (
        !appRows.length ||
        appRows[0].is_locked ||
        ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(appRows[0].status) ||
        appRows[0].company_status !== 'APPROVED'
      ) {
        const err = new Error('สถานะคำขอเปลี่ยนแปลงไปแล้ว');
        err.status = 409;
        throw err;
      }
      if (appRows[0].status === 'REJECTED') {
        await ensureBr01QuotaWhenReopening(conn, application);
      }

      const nextFilled = Number(postRows[0].filled_slots) + 1;
      const nextPostStatus = nextFilled >= Number(postRows[0].slots) ? 'CLOSED' : postRows[0].status;
      await conn.query(
        `UPDATE internship_postings SET filled_slots = ?, status = ? WHERE id = ?`,
        [nextFilled, nextPostStatus, application.posting_id]
      );

      await conn.query(
        `UPDATE applications
         SET status = 'APPROVED_COMPLETED',
             dve_status = 'APPROVED',
             dve_signature_url = ?,
             rejection_or_revision_reason = NULL,
             is_locked = 1,
             completed_at = NOW()
         WHERE id = ?`,
        [signatureUrl, appId]
      );

      // Auto-cancel other competing applications of the same student in this term (BR-01)
      await conn.query(
        `UPDATE applications
         SET status = 'CANCELLED',
             rejection_or_revision_reason = 'ระบบยกเลิกอัตโนมัติเนื่องจากได้รับอนุมัติฝึกงานแล้ว'
         WHERE student_user_id = ?
           AND academic_term_id = ?
           AND id <> ?
           AND status IN ('DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED', 'PENDING_COMPANY')`,
        [application.student_user_id, application.academic_term_id, appId]
      );

      for (const d of generatedDocs) {
        await conn.query(
          `INSERT INTO online_documents (application_id, document_type, document_number, snapshot_json, pdf_url, issued_by_user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [appId, d.document_type, d.document_number, d.snapshot_json, d.pdf_url, req.user.id]
        );
      }

      await conn.query(
        `INSERT INTO application_audit_logs (application_id, actor_user_id, actor_role, action_type, comment, ip_address)
         VALUES (?, ?, 'dve_staff', 'ISSUE_DOCS', ?, ?)`,
        [appId, req.user.id, comment || 'อนุมัติและออกเอกสารออนไลน์ 3 ฉบับเรียบร้อย', req.ip]
      );

      const parentIds = await getVerifiedParentIds(conn, application.student_user_id);
      await notifyUsers(
        conn,
        [application.student_user_id, application.advisor_user_id, application.company_owner_user_id, ...parentIds],
        'อนุมัติและออกเอกสารฝึกงานออนไลน์เรียบร้อยแล้ว',
        `คำขอฝึกงาน #${appId} (${application.student_name} - ${application.company_name}) ได้รับการอนุมัติครบทุกขั้นตอน สามารถดาวน์โหลดเอกสาร PDF 3 ฉบับได้แล้ว`,
        appId
      );

      return {
        id: appId,
        status: 'APPROVED_COMPLETED',
        is_locked: true,
        documents: generatedDocs.map((d) => ({
          document_type: d.document_type,
          document_number: d.document_number,
          pdf_url: d.pdf_url,
        })),
      };
    });

    return sendOk(res, completed);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/documents', authenticate, async (req, res, next) => {
  try {
    const appId = Number(req.params.id);
    const { application, errorStatus, errorMessage } = await getAuthorizedApplication(appId, req.user);
    if (!application) {
      return sendError(res, errorMessage, errorStatus);
    }

    const [docs] = await pool.query(
      `SELECT id, application_id, document_type, document_number, pdf_url, issued_by_user_id, issued_at
       FROM online_documents
       WHERE application_id = ?
       ORDER BY id ASC`,
      [appId]
    );
    return sendOk(res, docs);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
