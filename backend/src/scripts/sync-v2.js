const { pool, withTransaction } = require('../config/db');
const config = require('../config/env');

const REAL_DEPARTMENTS = [
  ['AUTO',  'ช่างยนต์ และเครื่องกล', 'BOTH'],
  ['MACH',  'ช่างกลโรงงาน และเทคนิคการผลิต', 'BOTH'],
  ['WELD',  'ช่างเชื่อมโลหะ และตรวจสอบทดสอบงานเชื่อม', 'BOTH'],
  ['ELEC',  'ช่างไฟฟ้ากำลัง', 'BOTH'],
  ['ELTR',  'ช่างอิเล็กทรอนิกส์', 'BOTH'],
  ['COMP',  'ช่างเทคนิคคอมพิวเตอร์', 'BOTH'],
  ['CONS',  'ช่างก่อสร้าง', 'BOTH'],
  ['ARCH',  'ช่างเทคนิคสถาปัตยกรรม', 'BOTH'],
  ['IT',    'ช่างเทคโนโลยีสารสนเทศ', 'BOTH'],
  ['RAIL',  'ช่างเทคนิคควบคุม และซ่อมบำรุงระบบขนส่งทางราง', 'BOTH'],
  ['MECH',  'ช่างเมคคาทรอนิกส์ และหุ่นยนต์', 'BOTH'],
  ['LOGI',  'การจัดการโลจิสติกส์', 'BOTH'],
  ['BTEC',  'เทคนิคพื้นฐาน', 'BOTH'],
  ['BTECH', 'เทคโนโลยีพื้นฐาน', 'BOTH'],
];

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [config.db.database, tableName, columnName]
  );
  return Number(rows[0].cnt) > 0;
}

async function main() {
  await withTransaction(async (conn) => {
    const hasAge = await columnExists(conn, 'student_profiles', 'age');
    if (!hasAge) {
      await conn.query(`ALTER TABLE student_profiles ADD COLUMN age TINYINT UNSIGNED NULL AFTER classroom_id`);
      console.log('[db:sync] Added student_profiles.age');
    }

    const hasGradeLevel = await columnExists(conn, 'student_profiles', 'grade_level');
    if (!hasGradeLevel) {
      await conn.query(`ALTER TABLE student_profiles ADD COLUMN grade_level VARCHAR(20) NULL AFTER age`);
      console.log('[db:sync] Added student_profiles.grade_level');
    }

    for (const [code, nameTh, levelType] of REAL_DEPARTMENTS) {
      await conn.query(
        `INSERT INTO departments (code, name_th, level_type, is_active)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name_th = VALUES(name_th), level_type = VALUES(level_type), is_active = 1`,
        [code, nameTh, levelType]
      );
    }

    await conn.query(
      `UPDATE departments SET is_active = 0 WHERE code IN ('DBT', 'ACCT', 'MKTG')`
    );

    await conn.query(
      `UPDATE student_profiles
       SET age = COALESCE(age, 18),
           grade_level = COALESCE(grade_level, 'ปวช.3')
       WHERE student_code = '67219010006'`
    );

    console.log('[db:sync] Synced 14 real Chonburi Technical College departments and student profile columns.');
  });
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[db:sync] Failed:', err.message);
    await pool.end();
    process.exit(1);
  });
