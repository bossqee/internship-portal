# เอกสารออกแบบระบบ (System Design) — ขั้นตอนที่ 4 (SDLC)

## 1. สถาปัตยกรรมระบบบน Cloud (Cloud System Architecture)
ระบบถูกออกแบบให้แยก Frontend และ Stateless Backend API เพื่อ Deploy ขึ้น Cloud จริงตั้งแต่เริ่มต้น โดยไม่พึ่งพาการจัดเก็บไฟล์ถาวรบน Disk ของเซิร์ฟเวอร์ (Ephemeral-safe):

```mermaid
flowchart LR
    U["ผู้ใช้งาน 6 บทบาท (Desktop / Mobile Browser)"] -->|"HTTPS"| FE["Next.js App Router (Vercel)"]
    FE -->|"REST API + JWT Bearer"| API["Node.js + Express.js API (Cloud Runtime)"]
    API -->|"Rate Limit + Auth + RBAC + Ownership"| MW["Security & Validation Layer"]
    MW -->|"Parameterized SQL (Pool)"| DB[("Cloud MySQL 8.0")]
    MW -->|"Upload / Signed URL"| OBJ[("Cloud Object Storage (PDF & Signature PNG)")]
    MW -->|"PDFKit / HTML-to-PDF"| PDF["Online Document Generator (3 เอกสาร + ลายเซ็น)"]
    PDF -->|"Save Snapshot PDF"| OBJ
```

---

## 2. แผนภาพความสัมพันธ์ข้อมูล (ER Diagram — 14 ตาราง)

```mermaid
erDiagram
    DEPARTMENTS ||--o{ CLASSROOMS : "has"
    DEPARTMENTS ||--o{ STUDENT_PROFILES : "enrolls"
    DEPARTMENTS ||--o{ ADVISOR_PROFILES : "assigns"
    DEPARTMENTS ||--o{ INTERNSHIP_POSTINGS : "targets"

    ACADEMIC_TERMS ||--o{ CLASSROOMS : "opens"
    ACADEMIC_TERMS ||--o{ INTERNSHIP_POSTINGS : "scopes"
    ACADEMIC_TERMS ||--o{ APPLICATIONS : "tracks"

    USERS ||--o| STUDENT_PROFILES : "has_student"
    USERS ||--o| ADVISOR_PROFILES : "has_advisor"
    USERS ||--o{ CLASSROOMS : "advises_one_per_term"
    USERS ||--o{ STUDENT_PARENTS : "student_links"
    USERS ||--o{ STUDENT_PARENTS : "parent_links"
    USERS ||--o{ PARENT_INVITE_CODES : "invites"
    USERS ||--o| COMPANIES : "owns"
    USERS ||--o{ APPLICATIONS : "submits"
    USERS ||--o{ APPLICATION_AUDIT_LOGS : "acts"
    USERS ||--o{ ONLINE_DOCUMENTS : "issues"
    USERS ||--o{ NOTIFICATIONS : "receives"

    CLASSROOMS ||--o{ STUDENT_PROFILES : "contains"
    COMPANIES ||--o{ INTERNSHIP_POSTINGS : "publishes"
    INTERNSHIP_POSTINGS ||--o{ APPLICATIONS : "receives"
    APPLICATIONS ||--o{ APPLICATION_AUDIT_LOGS : "records"
    APPLICATIONS ||--o{ ONLINE_DOCUMENTS : "generates"
    APPLICATIONS ||--o{ NOTIFICATIONS : "triggers"
```

---

## 3. โครงสร้างฐานข้อมูลและการบังคับกฎทางธุรกิจ (Database Design Summary)
สคริปต์ DDL ฉบับสมบูรณ์อยู่ที่ [schema.sql](file:///d:/project_inturn/docs/schema.sql) ออกแบบตามมาตรฐาน MySQL 8.0 InnoDB (`utf8mb4_0900_ai_ci`, `BIGINT UNSIGNED`, `DATETIME`, ไม่มี `ENUM` โดยใช้ `VARCHAR` + `CHECK` และ Composite Index ตามกฎ Leftmost Prefix):

| ตาราง | หน้าที่หลัก | กฎทางธุรกิจและ Constraint สำคัญ |
| :--- | :--- | :--- |
| `departments` | รายชื่อสาขาวิชาของวิทยาลัย | มี `code` ไม่ซ้ำ + Seed Data 11 สาขาเริ่มต้น (Admin จัดการได้) |
| `academic_terms` | ปีการศึกษาและภาคเรียน | `UNIQUE (academic_year, semester)` รองรับ `BR-07` |
| `users` | บัญชีผู้ใช้กลาง 6 บทบาท | `login_id` (`student`=รหัส 11 หลัก, `parent`=เบอร์มือถือ) + `password_hash` (bcrypt) + `locked_until` (`BR-09`) |
| `classrooms` | ห้องเรียนและครูที่ปรึกษาประจำภาคเรียน | `UNIQUE (academic_term_id, advisor_user_id)` บังคับ 1 ครูดูแล 1 ห้องในภาคเรียนนั้น (`BR-10`) |
| `student_profiles` | โปรไฟล์, เรซูเม่ PDF, แผนก/ห้อง | `student_code` 11 หลักไม่ซ้ำ, เก็บ `national_id_encrypted` แยกต่างหากสำหรับพิมพ์สัญญาเท่านั้น (`BR-09`) |
| `advisor_profiles` | สังกัดแผนกของครูที่ปรึกษา | ผูก `department_id` เพื่อตรวจสิทธิ์คู่กับ `classrooms` (`BR-10`) |
| `student_parents` | ความสัมพันธ์นักเรียน–ผู้ปกครอง | บังคับ `verification_status = 'VERIFIED'` ก่อนมีสิทธิ์อนุมัติ และตรวจใน API ไม่เกิน 2 บัญชีต่อนักเรียน (`BR-09`) |
| `parent_invite_codes` | รหัสเชิญสุ่ม 8 หลัก หมดอายุ 24 ชม. | ใช้ครั้งเดียว (`used_by_parent_id`) ปิดช่องโหว่การผูกจากรหัสนักศึกษาเปล่า (`BR-09`) |
| `companies` | ข้อมูลสถานประกอบการ | ต้องผ่าน `is_verified = 1` จาก `dve_staff` หรือ `admin` ก่อนประกาศแสดงผล (`BR-04`) |
| `internship_postings` | ประกาศรับสมัครฝึกงาน | เก็บ `slots`, `filled_slots`, `CHECK (filled_slots <= slots)` และ Index ค้นหาตามภาคเรียน+สาขา (`BR-05`) |
| `applications` | คำขอฝึกงาน สถานะ 3 ด่าน และลายเซ็น | `UNIQUE (student_user_id, posting_id, academic_term_id)` กันสมัครซ้ำ (`BR-01`) + `is_locked` (`BR-06`) |
| `application_audit_logs` | ประวัติการแก้ไขเบื้องต้นและอนุมัติ | เก็บ `actor_user_id`, `changed_fields_json`, `comment` ทุกการเปลี่ยนแปลง (`BR-03`) |
| `online_documents` | เอกสาร PDF ออนไลน์ 3 ฉบับ | `UNIQUE (application_id, document_type)` + `document_number` ไม่ซ้ำ + `snapshot_json` (`BR-06`, `BR-08`) |
| `notifications` | แจ้งเตือนภายในเว็บ | Index `(user_id, is_read, created_at)` เพื่อดึงรายการยังไม่อ่านได้รวดเร็ว |

### กลยุทธ์ Transaction & Locking (ป้องกัน Race Condition)
1. **การอนุมัติขั้นสุดท้ายของทวิภาคี (`APPROVED_COMPLETED`)**:
   - **นอก Transaction**: อัปโหลดไฟล์ลายเซ็น/สร้างไฟล์ PDF ลง Cloud Object Storage ก่อน เพื่อไม่ให้ถือ DB Lock ระหว่างทำ Network I/O
   - **ใน Transaction (`START TRANSACTION`)**: ล็อกแถวเรียงลำดับคงที่ (ป้องกัน Deadlock) คือ `internship_postings` (`FOR UPDATE` เพื่อตรวจ `filled_slots < slots` แล้ว +1 และปิดประกาศเป็น `CLOSED` หากเต็มตาม `BR-05`) → อัปเดต `applications` เปลี่ยนเป็น `APPROVED_COMPLETED` และ `is_locked = 1` → อัปเดตคำขออื่นที่ค้างอยู่ของนักเรียนคนเดียวกันเป็น `CANCELLED` (`BR-01`) → บันทึก `online_documents` + `application_audit_logs` + `notifications` แล้ว `COMMIT`

---

## 4. การออกแบบ REST API (API Specification)

ทุก Endpoint ยกเว้น `/api/auth/login`, `/api/auth/register-*`, และ `GET /api/postings` ต้องแนบ JWT Token ใน Header (`Authorization: Bearer <token>`) และผ่าน Middleware ตรวจสอบ Role + Ownership

### 4.1 Auth, บัญชี และความสัมพันธ์ผู้ใช้

| Method & Endpoint | สิทธิ์ (RBAC) | หน้าที่หลักและเงื่อนไขความปลอดภัย |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Public | Login แยกประเภท (`student`: รหัส 11 หลัก + เลข ปชช. 13 หลัก, `parent`: เบอร์/อีเมล + รหัสผ่าน, อื่นๆ: อีเมล/Username + รหัสผ่าน) พร้อม Rate Limit & Lockout |
| `POST /api/auth/register-parent` | Public | สมัครบัญชีผู้ปกครองด้วย `invite_code` 8 หลัก + เบอร์มือถือ (ห้ามซ้ำนักเรียน) → สร้าง `student_parents` สถานะ `PENDING_VERIFY` |
| `POST /api/auth/register-company` | Public | สมัครบัญชีสถานประกอบการ → สร้าง `companies` สถานะ `is_verified = 0` รอยืนยันจากทวิภาคี/Admin |
| `GET /api/auth/me` | ทุกบทบาท | ดึงข้อมูลผู้ใช้ปัจจุบัน, บทบาท, แผนก/ห้องเรียน และสถานะ `must_change_password` |
| `PATCH /api/auth/change-password` | ทุกบทบาท | เปลี่ยนรหัสผ่าน (ยกเว้น `student` ที่ยืนยันด้วยเลขบัตร ปชช.) |
| `POST /api/invites/parent` | `student` | สร้าง One-Time Invite Code 8 หลัก หมดอายุ 24 ชม. (ตรวจว่าผู้ปกครองที่ผูกอยู่ยังไม่ครบ 2 บัญชี) |
| `GET /api/student-parents` | `student`, `advisor`, `admin` | ดูรายการผู้ปกครองที่ผูกอยู่ (ครูที่ปรึกษาเห็นเฉพาะห้อง/แผนกของตนเอง) |
| `POST /api/student-parents` | `advisor`, `admin` | ผูกบัญชีผู้ปกครองให้นักเรียนโดยตรง (`VERIFIED` ทันที; ครูผูกได้เฉพาะนักเรียนในห้องตน) |
| `PATCH /api/student-parents/:id/verify` | `advisor`, `admin` | ยืนยันหรือปฏิเสธผู้ปกครองที่สมัครผ่าน Invite Code (ครูตรวจ `department_id` + `classroom_id` ของนักเรียน) |

### 4.2 ข้อมูลหลัก สาขาวิชา และห้องเรียน

| Method & Endpoint | สิทธิ์ (RBAC) | หน้าที่หลัก |
| :--- | :--- | :--- |
| `GET /api/departments` | Public / ทุกบทบาท | ดึงรายชื่อสาขาวิชาที่เปิดใช้งาน (`?includeInactive=true` สำหรับ Admin) |
| `POST /api/departments` | `admin` | เพิ่มสาขาวิชาใหม่ |
| `PATCH /api/departments/:id` | `admin` | แก้ไขชื่อ/รหัส/สถานะเปิด-ปิดสาขาวิชา |
| `GET /api/academic-terms` | ทุกบทบาท | ดึงปีการศึกษาและภาคเรียนทั้งหมด + ภาคเรียนปัจจุบัน |
| `POST /api/academic-terms` | `admin` | เพิ่มภาคเรียนใหม่ / ตั้งค่า `is_current` |
| `GET /api/classrooms` | `advisor`, `dve_staff`, `admin` | ดึงข้อมูลห้องเรียน (`advisor` เห็นเฉพาะห้องของตนเอง) |
| `POST /api/classrooms` | `admin` | สร้างห้องเรียนและกำหนดครูที่ปรึกษา 1 คนต่อ 1 ห้องต่อภาคเรียน (`BR-10`) |

### 4.3 สถานประกอบการ ประกาศฝึกงาน โปรไฟล์ และอัปโหลดไฟล์

| Method & Endpoint | สิทธิ์ (RBAC) | หน้าที่หลัก |
| :--- | :--- | :--- |
| `PATCH /api/companies/:id/verify` | `dve_staff`, `admin` | ยืนยันตัวตนสถานประกอบการ (`is_verified = 1`) ก่อนแสดงประกาศ (`BR-04`) |
| `GET /api/postings` | Public / ทุกบทบาท | สืบค้นประกาศ (`?termId=&departmentId=&province=&q=`) แสดงเฉพาะบริษัทที่ `is_verified = 1` และสถานะ `OPEN` |
| `GET /api/postings/:id` | Public / ทุกบทบาท | ดูรายละเอียดประกาศรับสมัครฝึกงาน |
| `POST /api/postings` | `company`, `admin` | ลงประกาศใหม่ (บริษัทต้อง `is_verified = 1` ก่อน) |
| `PATCH /api/postings/:id` | `company` (เจ้าของ), `admin` | แก้ไขประกาศ หรือเปิด/ปิดรับสมัคร |
| `GET /api/students/me` / `PATCH /api/students/me` | `student` | ดู/แก้ไขโปรไฟล์ส่วนตัวและข้อมูลติดต่อฉุกเฉิน |
| `POST /api/uploads/resume` | `student` | อัปโหลดไฟล์ PDF เรซูเม่ (ตรวจ MIME `application/pdf` + ขนาด ≤ 5 MB) ขึ้น Cloud Storage |
| `POST /api/uploads/signature` | `student`, `advisor`, `parent`, `company`, `dve_staff` | อัปโหลดภาพลายเซ็น PNG/JPEG จาก Canvas (ขนาด ≤ 1 MB) ขึ้น Cloud Storage |

### 4.4 คำขอฝึกงาน การอนุมัติ 3 ด่าน เอกสารออนไลน์ และรายงาน

| Method & Endpoint | สิทธิ์ (RBAC) | หน้าที่หลักและ Ownership Check |
| :--- | :--- | :--- |
| `POST /api/applications` | `student` | สร้าง/ส่งคำขอฝึกงาน (ตรวจ `BR-01`: ไม่ซ้ำประกาศเดิมและคำขอค้างอยู่ < 3 แห่ง, แนบเรซูเม่+ลายเซ็น) |
| `GET /api/applications` | ทุกบทบาท | ดึงรายการคำขอตามสิทธิ์: `student`=ของตน, `advisor`=เฉพาะห้อง/แผนกตน, `parent`=บุตรหลานที่ `VERIFIED`, `company`=ผู้สมัครในประกาศตนที่ผ่านด่าน 1 แล้ว, `dve_staff`/`admin`=ทั้งหมด |
| `GET /api/applications/:id` | ผู้เกี่ยวข้องในคำขอ | ดูรายละเอียดคำขอ, สถานะย่อย, เรซูเม่ Signed URL, ประวัติแก้ไข (`audit_logs`) และเอกสาร |
| `PATCH /api/applications/:id/basic-info` | `student`, `advisor`, `parent` | แก้ไขข้อมูลเบื้องต้น (`BR-03`: เบอร์ฉุกเฉิน, ที่อยู่ผู้ปกครอง, วันที่ฝึกงาน, หมายเหตุ) + บันทึก `audit_logs` |
| `PATCH /api/applications/:id/resubmit` | `student` | ส่งคำขอใหม่จาก `REVISION_REQUESTED` → `PENDING_ADVISOR_PARENT` |
| `PATCH /api/applications/:id/cancel` | `student` | ยกเลิกคำขอ (`CANCELLED`) ก่อนบริษัทตอบรับ |
| `POST /api/applications/:id/advisor-decision` | `advisor` | ครูที่ปรึกษา (ตรงห้อง/แผนก) กด `APPROVE` + ลายเซ็น / `REQUEST_REVISION` / `REJECT` |
| `POST /api/applications/:id/parent-decision` | `parent` | ผู้ปกครอง (`VERIFIED`) กด `APPROVE` + ลายเซ็น / `REQUEST_REVISION` / `REJECT` |
| `POST /api/applications/:id/company-decision` | `company` | สถานประกอบการเจ้าของประกาศ กด `APPROVE` + ลายเซ็น / `REJECT` (เฉพาะสถานะ `PENDING_COMPANY`) |
| `POST /api/applications/:id/dve-decision` | `dve_staff` | ทวิภาคีกด `APPROVE` + ลายเซ็น (ทำ Transaction ออกเอกสาร 3 ฉบับ + ล็อกคำขอ + ปิดคำขออื่น) / `REQUEST_REVISION` / `REJECT` |
| `GET /api/applications/:id/documents` | ผู้เกี่ยวข้องในคำขอ | ดูรายการเอกสารออนไลน์ 3 ฉบับ (`REQUEST_FORM`, `CONTRACT`, `REFERRAL_LETTER`) |
| `GET /api/documents/:id/pdf` | ผู้เกี่ยวข้องในคำขอ | ดาวน์โหลดเอกสาร PDF ฉบับที่ฝังลายเซ็นทุกฝ่ายแล้ว |
| `GET /api/notifications` / `PATCH /api/notifications/:id/read` | ทุกบทบาท | ดึงรายการแจ้งเตือนของตนเองและทำเครื่องหมายอ่านแล้ว |
| `GET /api/reports/summary` | `advisor`, `company`, `dve_staff`, `admin` | สรุปสถิติจำนวนคำขอ ผ่านการอนุมัติ แยกตามสาขาวิชาและภาคเรียน |

---

## 5. การออกแบบ UI/UX, Sitemap และ Wireframe เบื้องต้น

### 5.1 Sitemap ตามบทบาทผู้ใช้ (Next.js App Router)
- **สาธารณะ**: `/` (หน้าหลักประชาสัมพันธ์), `/postings` (ค้นหาประกาศ), `/postings/[id]`, `/login` (Tab เลือกบทบาท: นักเรียน / ผู้ปกครอง / บุคลากรและบริษัท), `/register/parent`, `/register/company`
- **นักเรียน (`/student`)**: `/student/dashboard`, `/student/profile` (อัปโหลดเรซูเม่ PDF + วาดลายเซ็น), `/student/applications`, `/student/parent-invite` (สร้าง Invite Code 8 หลัก)
- **ครูที่ปรึกษา (`/advisor`)**: `/advisor/dashboard` (เฉพาะห้องที่ดูแล), `/advisor/parents-verify` (ตรวจและยืนยันผู้ปกครอง), `/advisor/applications/[id]` (แก้ไขเบื้องต้น + อนุมัติ + วาดลายเซ็น)
- **ผู้ปกครอง (`/parent`)**: `/parent/dashboard` (Mobile-First), `/parent/applications/[id]` (ดูข้อมูล แก้ไขเบื้องต้น อนุมัติ + วาดลายเซ็นบนมือถือ)
- **สถานประกอบการ (`/company`)**: `/company/dashboard`, `/company/postings`, `/company/applicants/[id]` (ดูเรซูเม่ PDF + ตอบรับ + ลายเซ็น)
- **เจ้าหน้าที่ทวิภาคี (`/dve`)**: `/dve/dashboard`, `/dve/companies-verify`, `/dve/applications/[id]` (อนุมัติ + ออกเอกสาร PDF 3 ฉบับ)
- **ผู้ดูแลระบบ (`/admin`)**: `/admin/departments`, `/admin/classrooms`, `/admin/users`, `/admin/relations`, `/admin/reports`

### 5.2 โครงสร้าง Wireframe 3 หน้าจอหลัก

#### (ก) หน้าค้นหาและประชาสัมพันธ์ประกาศฝึกงาน (`/postings`)
```text
+-------------------------------------------------------------------+
| [โลโก้วิทยาลัยเทคนิคชลบุรี]   ค้นหาที่ฝึกงาน   [กระดิ่ง] [เข้าสู่ระบบ] |
+-------------------------------------------------------------------+
| ค้นหา: [ ชื่อบริษัท / ตำแหน่ง... ]  สาขา: [ ทั้งหมด v ]  ภาค: [2/2569] |
+-------------------------------------------------------------------+
|  +---------------------------+   +---------------------------+    |
|  | ช่างเทคนิคฝึกหัด (IT)       |   | ช่างยนต์ฝึกหัด (AUTO)      |    |
|  | บจก. ชลบุรีเทค จำกัด       |   | ศูนย์บริการอมตะซิตี้        |    |
|  | นิคมอมตะซิตี้ จ.ชลบุรี       |   | อ.เมือง จ.ชลบุรี            |    |
|  | รับ 3 คน (ว่าง 2) | เบี้ยเลี้ยง|   | รับ 5 คน (ว่าง 5) | มีที่พัก  |    |
|  |        [ ดูรายละเอียด / สมัคร ] |        [ ดูรายละเอียด / สมัคร ] |    |
|  +---------------------------+   +---------------------------+    |
+-------------------------------------------------------------------+
```

#### (ข) หน้าตรวจ แก้ไขเบื้องต้น และอนุมัติ + วาดลายเซ็นบนมือถือ (`/parent` & `/advisor`)
```text
+------------------------------------------+
| < กลับ   คำขอฝึกงาน #1024                |
+------------------------------------------+
| [Status Stepper]                         |
| (✓) ส่งคำขอ -> (●) ครู/ผู้ปกครอง -> ( ) บริษัท -> ( ) ทวิภาคี |
+------------------------------------------+
| ข้อมูลนักเรียน: นายสมชาย ใจดี (ปวช.3 IT/1)|
| สถานประกอบการ: บจก. ชลบุรีเทค จำกัด       |
| ระยะเวลา: 1 พ.ย. 69 - 28 ก.พ. 70         |
+------------------------------------------+
| แก้ไขข้อมูลเบื้องต้น (บันทึกประวัติอัตโนมัติ)  |
| เบอร์ฉุกเฉิน: [ 081-234-5678          ]  |
| ที่อยู่ผู้ปกครอง: [ ต.บ้านสวน อ.เมือง... ]  |
| [ บันทึกการแก้ไขเบื้องต้น ]               |
+------------------------------------------+
| ลายเซ็นผู้อนุมัติ (วาดด้วยนิ้ว/เมาส์)      |
| +--------------------------------------+ |
| |        [  พื้นที่ Canvas ลายเซ็น  ]     | |
| +--------------------------------------+ |
| [ ล้างลายเซ็น ]       [ ใช้อัปโหลดภาพ ]  |
| หมายเหตุ/เหตุผล: [                     ] |
| [ ไม่อนุมัติ ] [ ส่งกลับแก้ไข ] [ อนุมัติ ] |
+------------------------------------------+
```

#### (ค) หน้าอนุมัติทวิภาคีและออกเอกสารออนไลน์ 3 ฉบับ (`/dve/applications/[id]`)
```text
+-------------------------------------------------------------------+
| คำขอ #1024 - นายสมชาย ใจดี | สถานะ: รอเจ้าหน้าที่ทวิภาคีอนุมัติ      |
+-------------------------------------------------------------------+
| ตรวจสอบผลการลงนามก่อนหน้า:                                         |
| [✓] นักเรียน (ลายเซ็น) [✓] ผู้ปกครอง (ลายเซ็น)                     |
| [✓] ครูที่ปรึกษา (ลายเซ็น) [✓] สถานประกอบการ (ลายเซ็น)              |
+-------------------------------------------------------------------+
| เลขที่หนังสือส่งตัว: [ ศธ 0618.02/____ ]  ลายเซ็นทวิภาคี: [วาด/เลือก] |
| [ ส่งกลับแก้ไข ]   [ อนุมัติและสร้างเอกสารออนไลน์ 3 ฉบับ (PDF) ]     |
+-------------------------------------------------------------------+
| เอกสารที่สร้างแล้ว (หลังกดอนุมัติ):                                 |
|  1. ใบคำร้องขอฝึกงาน.pdf           [ ดูตัวอย่าง ] [ ดาวน์โหลด ]    |
|  2. สัญญาฝึกงาน/ฝึกอาชีพ.pdf       [ ดูตัวอย่าง ] [ ดาวน์โหลด ]    |
|  3. หนังสือส่งตัวนักศึกษาฝึกงาน.pdf  [ ดูตัวอย่าง ] [ ดาวน์โหลด ]    |
+-------------------------------------------------------------------+
```

### 5.3 แนวทาง Responsive UI/UX
- **Mobile-First** สำหรับหน้าจอ `parent` และ `student` (ปุ่มขนาด ≥ 44px, Tab ชัดเจน, Signature Canvas รองรับ Touch Event บนมือถือโดยไม่เลื่อนหน้าจอขณะวาด)
- **Desktop Dashboard** พร้อม Sidebar & Filter Table สำหรับ `advisor`, `company`, `dve_staff`, และ `admin`
