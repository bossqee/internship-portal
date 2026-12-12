const { pool } = require('../config/db');

/**
 * Fetches an application with joined metadata and verifies that reqUser has
 * RBAC + ownership permission to access it.
 * Returns { application, errorStatus, errorMessage }.
 */
async function getAuthorizedApplication(applicationId, reqUser) {
  const [rows] = await pool.query(
    `SELECT a.*,
            stu.full_name AS student_name, stu.email AS student_email, stu.phone AS student_phone,
            sp.student_code, sp.department_id AS student_department_id, sp.classroom_id AS student_classroom_id,
            d.name_th AS department_name,
            cl.grade_level, cl.room_name, cl.advisor_user_id,
            adv.full_name AS advisor_name,
            p.title AS posting_title, p.work_location, p.slots, p.filled_slots, p.company_id,
            c.company_name, c.address AS company_address, c.contact_person, c.owner_user_id AS company_owner_user_id,
            t.academic_year, t.semester
     FROM applications a
     JOIN users stu ON stu.id = a.student_user_id
     JOIN student_profiles sp ON sp.user_id = a.student_user_id
     JOIN departments d ON d.id = sp.department_id
     JOIN classrooms cl ON cl.id = sp.classroom_id
     LEFT JOIN users adv ON adv.id = cl.advisor_user_id
     JOIN internship_postings p ON p.id = a.posting_id
     JOIN companies c ON c.id = p.company_id
     JOIN academic_terms t ON t.id = a.academic_term_id
     WHERE a.id = ?
     LIMIT 1`,
    [applicationId]
  );

  if (!rows.length) {
    return { application: null, errorStatus: 404, errorMessage: 'ไม่พบคำขอฝึกงานที่ระบุ' };
  }

  const app = rows[0];

  if (reqUser.role === 'admin' || reqUser.role === 'dve_staff') {
    return { application: app, errorStatus: null, errorMessage: null };
  }

  if (reqUser.role === 'student') {
    if (Number(app.student_user_id) === reqUser.id) {
      return { application: app, errorStatus: null, errorMessage: null };
    }
    return { application: null, errorStatus: 403, errorMessage: 'คุณไม่มีสิทธิ์เข้าถึงคำขอของนักเรียนคนอื่น' };
  }

  if (reqUser.role === 'advisor') {
    const scope = reqUser.advisorScope;
    if (
      scope &&
      scope.classroom_id &&
      Number(app.student_department_id) === Number(scope.department_id) &&
      Number(app.student_classroom_id) === Number(scope.classroom_id)
    ) {
      return { application: app, errorStatus: null, errorMessage: null };
    }
    return { application: null, errorStatus: 403, errorMessage: 'คุณไม่มีสิทธิ์เข้าถึงคำขอของนักเรียนนอกห้องหรือนอกแผนกของตน (BR-10)' };
  }

  if (reqUser.role === 'parent') {
    const [relRows] = await pool.query(
      `SELECT id
       FROM student_parents
       WHERE student_user_id = ? AND parent_user_id = ? AND verification_status = 'VERIFIED'
       LIMIT 1`,
      [app.student_user_id, reqUser.id]
    );
    if (relRows.length) {
      return { application: app, errorStatus: null, errorMessage: null };
    }
    return { application: null, errorStatus: 403, errorMessage: 'บัญชีผู้ปกครองยังไม่ได้รับการยืนยันหรือไม่ได้ผูกกับนักเรียนคนนี้ (BR-09)' };
  }

  if (reqUser.role === 'company') {
    const companyVisible =
      app.company_status !== 'PENDING' ||
      ['PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED'].includes(app.status);

    if (Number(app.company_owner_user_id) === reqUser.id && companyVisible) {
      return { application: app, errorStatus: null, errorMessage: null };
    }
    return { application: null, errorStatus: 403, errorMessage: 'คุณไม่มีสิทธิ์เข้าถึงคำขอฝึกงานนี้' };
  }

  return { application: null, errorStatus: 403, errorMessage: 'ไม่มีสิทธิ์เข้าถึงคำขอฝึกงานนี้' };
}

module.exports = {
  getAuthorizedApplication,
};
