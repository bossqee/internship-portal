-- ============================================================================
-- ระบบสารสนเทศเพื่อประชาสัมพันธ์และจัดหาสถานที่ฝึกงานสำหรับนักเรียนและนักศึกษา
-- กรณีศึกษา: วิทยาลัยเทคนิคชลบุรี
-- MySQL 8.0+ / InnoDB / utf8mb4_0900_ai_ci
-- ============================================================================

CREATE DATABASE IF NOT EXISTS chonburi_internship
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE chonburi_internship;

-- 1. สาขาวิชา (Departments)
CREATE TABLE IF NOT EXISTS departments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(20) NOT NULL,
  name_th VARCHAR(150) NOT NULL,
  level_type VARCHAR(30) NOT NULL COMMENT 'VOC_CERT (ปวช.) | HIGH_VOC (ปวส.) | BOTH',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_departments_code (code),
  KEY idx_departments_active (is_active, name_th)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. ปีการศึกษาและภาคเรียน (Academic Terms) - BR-07
CREATE TABLE IF NOT EXISTS academic_terms (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  academic_year SMALLINT UNSIGNED NOT NULL COMMENT 'เช่น 2569',
  semester TINYINT UNSIGNED NOT NULL COMMENT '1, 2, หรือ 3 (ภาคฤดูร้อน)',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_terms_year_sem (academic_year, semester),
  KEY idx_terms_current (is_current)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. บัญชีผู้ใช้งานกลาง (Users - 6 RBAC Roles) - BR-09
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role VARCHAR(20) NOT NULL COMMENT 'student | advisor | parent | company | dve_staff | admin',
  login_id VARCHAR(64) NOT NULL COMMENT 'student=รหัสนักศึกษา 11 หลัก, parent=เบอร์มือถือ, อื่นๆ=email/username',
  email VARCHAR(150) NULL,
  phone VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL COMMENT 'bcrypt hash (รวมถึง hash เลขบัตร ปชช. ของ student)',
  full_name VARCHAR(150) NOT NULL,
  signature_url VARCHAR(500) NULL COMMENT 'รูปลายเซ็นเริ่มต้นบน Cloud Object Storage',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_login_id (login_id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_phone (phone),
  KEY idx_users_role_active (role, is_active),
  CONSTRAINT chk_users_role CHECK (role IN ('student', 'advisor', 'parent', 'company', 'dve_staff', 'admin'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. ห้องเรียน / กลุ่มเรียน (Classrooms - 1 Advisor : 1 Classroom per Term) - BR-10
CREATE TABLE IF NOT EXISTS classrooms (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  department_id BIGINT UNSIGNED NOT NULL,
  academic_term_id BIGINT UNSIGNED NOT NULL,
  grade_level VARCHAR(20) NOT NULL COMMENT 'เช่น ปวช.3, ปวส.2',
  room_name VARCHAR(30) NOT NULL COMMENT 'เช่น ห้อง 1, ทส.3/1',
  advisor_user_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_classrooms_advisor_term (academic_term_id, advisor_user_id),
  UNIQUE KEY uq_classrooms_dept_term_name (department_id, academic_term_id, grade_level, room_name),
  KEY idx_classrooms_advisor (advisor_user_id),
  CONSTRAINT fk_classrooms_dept FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_classrooms_term FOREIGN KEY (academic_term_id) REFERENCES academic_terms (id),
  CONSTRAINT fk_classrooms_advisor FOREIGN KEY (advisor_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. ข้อมูลส่วนตัวนักเรียน/นักศึกษา (Student Profiles)
CREATE TABLE IF NOT EXISTS student_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  student_code CHAR(11) NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  classroom_id BIGINT UNSIGNED NOT NULL,
  age TINYINT UNSIGNED NULL,
  grade_level VARCHAR(20) NULL,
  gpa DECIMAL(3, 2) NULL,
  address TEXT NULL,
  emergency_contact_name VARCHAR(150) NULL,
  emergency_contact_phone VARCHAR(20) NULL,
  resume_url VARCHAR(500) NULL,
  resume_filename VARCHAR(255) NULL,
  national_id_encrypted VARBINARY(255) NULL COMMENT 'AES-256-GCM encrypted สำหรับใช้พิมพ์สัญญาฝึกงานเท่านั้น',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_student_code (student_code),
  KEY idx_students_dept_class (department_id, classroom_id),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_students_dept FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_students_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 6. ข้อมูลครูที่ปรึกษา (Advisor Profiles - สังกัด 1 แผนก) - BR-10
CREATE TABLE IF NOT EXISTS advisor_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  employee_code VARCHAR(30) NULL,
  position_title VARCHAR(100) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_advisors_dept (department_id),
  CONSTRAINT fk_advisors_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_advisors_dept FOREIGN KEY (department_id) REFERENCES departments (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 7. ความสัมพันธ์นักเรียน–ผู้ปกครอง (Student-Parent Relations) - BR-09
CREATE TABLE IF NOT EXISTS student_parents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_user_id BIGINT UNSIGNED NOT NULL,
  parent_user_id BIGINT UNSIGNED NOT NULL,
  relationship_type VARCHAR(30) NOT NULL COMMENT 'บิดา | มารดา | ผู้ปกครอง',
  verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING_VERIFY' COMMENT 'PENDING_VERIFY | VERIFIED | REJECTED',
  verified_by_user_id BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_parent_pair (student_user_id, parent_user_id),
  KEY idx_sp_parent_status (parent_user_id, verification_status),
  KEY idx_sp_student_status (student_user_id, verification_status),
  CONSTRAINT fk_sp_student FOREIGN KEY (student_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_parent FOREIGN KEY (parent_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_verifier FOREIGN KEY (verified_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_sp_status CHECK (verification_status IN ('PENDING_VERIFY', 'VERIFIED', 'REJECTED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 8. รหัสเชิญผู้ปกครองแบบใช้ครั้งเดียว (Parent Invite Codes - หมดอายุ 24 ชม.) - BR-09
CREATE TABLE IF NOT EXISTS parent_invite_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_user_id BIGINT UNSIGNED NOT NULL,
  code CHAR(8) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_by_parent_id BIGINT UNSIGNED NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invite_code (code),
  KEY idx_invite_student_exp (student_user_id, expires_at),
  CONSTRAINT fk_invite_student FOREIGN KEY (student_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_invite_parent FOREIGN KEY (used_by_parent_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 9. สถานประกอบการ (Companies) - BR-04
CREATE TABLE IF NOT EXISTS companies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  tax_id VARCHAR(20) NULL,
  business_type VARCHAR(100) NULL,
  address TEXT NOT NULL,
  province VARCHAR(100) NOT NULL,
  contact_person VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  contact_email VARCHAR(150) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  verified_by_user_id BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_companies_owner (owner_user_id),
  KEY idx_companies_verified_prov (is_verified, province),
  CONSTRAINT fk_companies_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_companies_verifier FOREIGN KEY (verified_by_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 10. ประกาศรับสมัครฝึกงาน (Internship Postings) - BR-05, BR-07
CREATE TABLE IF NOT EXISTS internship_postings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  company_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  academic_term_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  requirements TEXT NULL,
  work_location VARCHAR(255) NOT NULL,
  allowance_info VARCHAR(150) NULL,
  slots SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  filled_slots SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' COMMENT 'DRAFT | OPEN | CLOSED',
  application_deadline DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_postings_search (academic_term_id, department_id, status, created_at),
  KEY idx_postings_company (company_id, status),
  CONSTRAINT fk_postings_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_postings_dept FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_postings_term FOREIGN KEY (academic_term_id) REFERENCES academic_terms (id),
  CONSTRAINT chk_postings_slots CHECK (slots >= 1 AND filled_slots <= slots),
  CONSTRAINT chk_postings_status CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 11. คำขอฝึกงานและการอนุมัติ 3 ด่าน (Applications & Multi-stage Approvals) - BR-01..BR-08
CREATE TABLE IF NOT EXISTS applications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_user_id BIGINT UNSIGNED NOT NULL,
  posting_id BIGINT UNSIGNED NOT NULL,
  academic_term_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    COMMENT 'DRAFT | PENDING_ADVISOR_PARENT | REVISION_REQUESTED | PENDING_COMPANY | PENDING_DVE | APPROVED_COMPLETED | REJECTED | CANCELLED',
  advisor_status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
    COMMENT 'PENDING | APPROVED | REVISION_REQUESTED | REJECTED',
  parent_status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
    COMMENT 'PENDING | APPROVED | REVISION_REQUESTED | REJECTED',
  company_status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
    COMMENT 'PENDING | APPROVED | REJECTED',
  dve_status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
    COMMENT 'PENDING | APPROVED | REVISION_REQUESTED | REJECTED',
  internship_start_date DATE NOT NULL,
  internship_end_date DATE NOT NULL,
  emergency_contact_name VARCHAR(150) NOT NULL,
  emergency_contact_phone VARCHAR(20) NOT NULL,
  parent_address TEXT NOT NULL,
  student_note TEXT NULL,
  resume_url_snapshot VARCHAR(500) NOT NULL,
  student_signature_url VARCHAR(500) NULL,
  advisor_signature_url VARCHAR(500) NULL,
  parent_signature_url VARCHAR(500) NULL,
  company_signature_url VARCHAR(500) NULL,
  dve_signature_url VARCHAR(500) NULL,
  rejection_or_revision_reason TEXT NULL,
  is_locked TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 เมื่อออกเอกสารแล้ว (BR-06)',
  submitted_at DATETIME NULL,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_apps_student_posting_term (student_user_id, posting_id, academic_term_id),
  KEY idx_apps_term_status (academic_term_id, status, updated_at),
  KEY idx_apps_student_term (student_user_id, academic_term_id, status),
  KEY idx_apps_posting_status (posting_id, status),
  CONSTRAINT fk_apps_student FOREIGN KEY (student_user_id) REFERENCES users (id),
  CONSTRAINT fk_apps_posting FOREIGN KEY (posting_id) REFERENCES internship_postings (id),
  CONSTRAINT fk_apps_term FOREIGN KEY (academic_term_id) REFERENCES academic_terms (id),
  CONSTRAINT chk_apps_status CHECK (status IN (
    'DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED',
    'PENDING_COMPANY', 'PENDING_DVE', 'APPROVED_COMPLETED',
    'REJECTED', 'CANCELLED'
  ))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 12. ประวัติการแก้ไขและพิจารณาคำขอ (Audit Logs) - BR-03
CREATE TABLE IF NOT EXISTS application_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  actor_user_id BIGINT UNSIGNED NOT NULL,
  actor_role VARCHAR(20) NOT NULL,
  action_type VARCHAR(40) NOT NULL COMMENT 'SUBMIT | EDIT_BASIC | APPROVE | REQUEST_REVISION | REJECT | CANCEL | ISSUE_DOCS',
  changed_fields_json JSON NULL,
  comment TEXT NULL,
  ip_address VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_app_time (application_id, created_at),
  KEY idx_audit_actor (actor_user_id, created_at),
  CONSTRAINT fk_audit_app FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 13. เอกสารออนไลน์ 3 ฉบับ (Online Documents + Snapshot) - BR-06, BR-08
CREATE TABLE IF NOT EXISTS online_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(30) NOT NULL COMMENT 'REQUEST_FORM | CONTRACT | REFERRAL_LETTER',
  document_number VARCHAR(50) NOT NULL,
  snapshot_json JSON NOT NULL COMMENT 'ข้อมูลคำขอและ URL ลายเซ็น ณ เวลาออกเอกสาร',
  pdf_url VARCHAR(500) NOT NULL,
  issued_by_user_id BIGINT UNSIGNED NOT NULL,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_docs_number (document_number),
  UNIQUE KEY uq_docs_app_type (application_id, document_type),
  CONSTRAINT fk_docs_app FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
  CONSTRAINT fk_docs_issuer FOREIGN KEY (issued_by_user_id) REFERENCES users (id),
  CONSTRAINT chk_docs_type CHECK (document_type IN ('REQUEST_FORM', 'CONTRACT', 'REFERRAL_LETTER'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 14. การแจ้งเตือนภายในเว็บ (In-App Notifications)
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  related_application_id BIGINT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user_unread (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_app FOREIGN KEY (related_application_id) REFERENCES applications (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 15. การสมัครรับการแจ้งเตือนแบบ Web Push (Push Subscriptions)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  endpoint VARCHAR(500) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(255) NOT NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint),
  KEY idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================================
-- Seed Data เริ่มต้น (วิทยาลัยเทคนิคชลบุรี)
-- ============================================================================
INSERT IGNORE INTO departments (code, name_th, level_type, is_active) VALUES
  ('AUTO',  'ช่างยนต์ และเครื่องกล', 'BOTH', 1),
  ('MACH',  'ช่างกลโรงงาน และเทคนิคการผลิต', 'BOTH', 1),
  ('WELD',  'ช่างเชื่อมโลหะ และตรวจสอบทดสอบงานเชื่อม', 'BOTH', 1),
  ('ELEC',  'ช่างไฟฟ้ากำลัง', 'BOTH', 1),
  ('ELTR',  'ช่างอิเล็กทรอนิกส์', 'BOTH', 1),
  ('COMP',  'ช่างเทคนิคคอมพิวเตอร์', 'BOTH', 1),
  ('CONS',  'ช่างก่อสร้าง', 'BOTH', 1),
  ('ARCH',  'ช่างเทคนิคสถาปัตยกรรม', 'BOTH', 1),
  ('IT',    'ช่างเทคโนโลยีสารสนเทศ', 'BOTH', 1),
  ('RAIL',  'ช่างเทคนิคควบคุม และซ่อมบำรุงระบบขนส่งทางราง', 'BOTH', 1),
  ('MECH',  'ช่างเมคคาทรอนิกส์ และหุ่นยนต์', 'BOTH', 1),
  ('LOGI',  'การจัดการโลจิสติกส์', 'BOTH', 1),
  ('BTEC',  'เทคนิคพื้นฐาน', 'BOTH', 1),
  ('BTECH', 'เทคโนโลยีพื้นฐาน', 'BOTH', 1);

INSERT IGNORE INTO academic_terms (academic_year, semester, start_date, end_date, is_current) VALUES
  (2569, 2, '2026-10-15', '2027-02-28', 1);
