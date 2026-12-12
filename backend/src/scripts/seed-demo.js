const { pool, withTransaction } = require('../config/db');
const { hashSecret, encryptNationalId } = require('../utils/crypto');

async function ensureUser(conn, { role, loginId, email, phone, secretPlain, fullName }) {
  const [existing] = await conn.query(`SELECT id FROM users WHERE login_id = ? LIMIT 1`, [loginId]);
  if (existing.length) {
    return Number(existing[0].id);
  }
  const passwordHash = await hashSecret(secretPlain);
  const [res] = await conn.query(
    `INSERT INTO users (role, login_id, email, phone, password_hash, full_name, is_active, must_change_password)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
    [role, loginId, email || null, phone || null, passwordHash, fullName]
  );
  return Number(res.insertId);
}

async function main() {
  await withTransaction(async (conn) => {
    const [deptRows] = await conn.query(`SELECT id FROM departments WHERE code = 'IT' LIMIT 1`);
    if (!deptRows.length) {
      throw new Error("Department 'IT' not found. Run npm run db:init first.");
    }
    const itDeptId = Number(deptRows[0].id);

    const [termRows] = await conn.query(
      `SELECT id FROM academic_terms WHERE academic_year = 2569 AND semester = 2 LIMIT 1`
    );
    if (!termRows.length) {
      throw new Error("Academic term 2/2569 not found. Run npm run db:init first.");
    }
    const termId = Number(termRows[0].id);

    const adminId = await ensureUser(conn, {
      role: 'admin',
      loginId: 'admin',
      email: 'admin@ctc.ac.th',
      phone: '038277001',
      secretPlain: 'Admin@1234',
      fullName: 'ผู้ดูแลระบบ วิทยาลัยเทคนิคชลบุรี',
    });

    const dveId = await ensureUser(conn, {
      role: 'dve_staff',
      loginId: 'dve@ctc.ac.th',
      email: 'dve@ctc.ac.th',
      phone: '038277002',
      secretPlain: 'DveStaff@1234',
      fullName: 'เจ้าหน้าที่งานทวิภาคี',
    });

    const advisorId = await ensureUser(conn, {
      role: 'advisor',
      loginId: 'advisor.it@ctc.ac.th',
      email: 'advisor.it@ctc.ac.th',
      phone: '0891112233',
      secretPlain: 'Advisor@1234',
      fullName: 'อ.วิชัย ใจดี (ครูที่ปรึกษา IT)',
    });

    await conn.query(
      `INSERT IGNORE INTO advisor_profiles (user_id, department_id, employee_code, position_title)
       VALUES (?, ?, 'ADV-IT-01', 'ครูที่ปรึกษาแผนกเทคโนโลยีสารสนเทศ')`,
      [advisorId, itDeptId]
    );

    const [existingClass] = await conn.query(
      `SELECT id FROM classrooms
       WHERE department_id = ? AND academic_term_id = ? AND grade_level = 'ปวช.3' AND room_name = 'ห้อง 1'
       LIMIT 1`,
      [itDeptId, termId]
    );

    let classroomId;
    if (existingClass.length) {
      classroomId = Number(existingClass[0].id);
    } else {
      const [classRes] = await conn.query(
        `INSERT INTO classrooms (department_id, academic_term_id, grade_level, room_name, advisor_user_id)
         VALUES (?, ?, 'ปวช.3', 'ห้อง 1', ?)`,
        [itDeptId, termId, advisorId]
      );
      classroomId = Number(classRes.insertId);
    }

    const demoNationalId = '1200100123456';
    const studentId = await ensureUser(conn, {
      role: 'student',
      loginId: '67219010006',
      email: '67219010006@student.ctc.ac.th',
      phone: '0810000006',
      secretPlain: demoNationalId,
      fullName: 'นายสมชาย ใจดี',
    });

    await conn.query(
      `INSERT IGNORE INTO student_profiles (
         user_id, student_code, department_id, classroom_id, gpa,
         address, emergency_contact_name, emergency_contact_phone, national_id_encrypted
       ) VALUES (?, '67219010006', ?, ?, 3.65, 'ต.บ้านสวน อ.เมือง จ.ชลบุรี', 'นางสมหญิง ใจดี', '0812345678', ?)`,
      [studentId, itDeptId, classroomId, encryptNationalId(demoNationalId)]
    );

    const parentId = await ensureUser(conn, {
      role: 'parent',
      loginId: '0812345678',
      email: 'parent.demo@example.com',
      phone: '0812345678',
      secretPlain: 'Parent@1234',
      fullName: 'นางสมหญิง ใจดี',
    });

    await conn.query(
      `INSERT IGNORE INTO student_parents (
         student_user_id, parent_user_id, relationship_type,
         verification_status, verified_by_user_id, verified_at
       ) VALUES (?, ?, 'มารดา', 'VERIFIED', ?, NOW())`,
      [studentId, parentId, advisorId]
    );

    const companyOwnerId = await ensureUser(conn, {
      role: 'company',
      loginId: 'hr@chonburitech.co.th',
      email: 'hr@chonburitech.co.th',
      phone: '038123456',
      secretPlain: 'Company@1234',
      fullName: 'ฝ่ายบุคคล บจก. ชลบุรีเทค',
    });

    await conn.query(
      `INSERT IGNORE INTO companies (
         owner_user_id, company_name, tax_id, business_type, address, province,
         contact_person, contact_phone, contact_email, is_verified, verified_by_user_id, verified_at
       ) VALUES (?, 'บริษัท ชลบุรีเทค จำกัด', '0205560001234', 'พัฒนาซอฟต์แวร์และไอที',
                 'นิคมอุตสาหกรรมอมตะซิตี้ ต.ดอนหัวฬ่อ อ.เมือง', 'ชลบุรี',
                 'คุณสุชาติ HR', '038123456', 'hr@chonburitech.co.th', 1, ?, NOW())`,
      [companyOwnerId, dveId]
    );

    console.log('[db:seed] Demo accounts seeded for all 6 roles (admin, dve_staff, advisor, student, parent, company).');
    console.log(`[db:seed] Admin ID=${adminId}, DVE ID=${dveId}, Advisor ID=${advisorId}, Student ID=${studentId}, Parent ID=${parentId}`);
  });
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[db:seed] Failed:', err.message);
    await pool.end();
    process.exit(1);
  });
