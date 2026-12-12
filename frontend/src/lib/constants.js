export const APPLICATION_STATUS_META = {
  DRAFT: {
    label: 'ฉบับร่าง',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  PENDING_ADVISOR_PARENT: {
    label: 'รอครูที่ปรึกษาและผู้ปกครอง',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  REVISION_REQUESTED: {
    label: 'ส่งกลับแก้ไข',
    badgeClass: 'bg-[#FFEDD5] text-[#7C2D12] border-[#C2410C]/40',
  },
  PENDING_COMPANY: {
    label: 'รอสถานประกอบการตอบรับ',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
  },
  PENDING_DVE: {
    label: 'รอเจ้าหน้าที่ทวิภาคีอนุมัติ',
    badgeClass: 'bg-[#CCFBF1] text-[#003D35] border-[#006B5E]/40',
  },
  APPROVED_COMPLETED: {
    label: 'อนุมัติครบถ้วน (ออกเอกสารแล้ว)',
    badgeClass: 'bg-emerald-100 text-[#15803D] border-emerald-300',
  },
  REJECTED: {
    label: 'ไม่ผ่านการอนุมัติ',
    badgeClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]/40',
  },
  CANCELLED: {
    label: 'ยกเลิกคำขอ',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-300',
  },
};

export const ACTOR_DECISION_META = {
  APPROVED: {
    label: 'อนุมัติแล้ว',
    shortLabel: 'อนุมัติแล้ว',
    pillClass: 'bg-emerald-100 text-[#15803D] border-emerald-300',
  },
  REJECTED: {
    label: 'ไม่อนุมัติ',
    shortLabel: 'ไม่อนุมัติ',
    pillClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]/40',
  },
  REVISION_REQUESTED: {
    label: 'ส่งกลับแก้ไข',
    shortLabel: 'ส่งกลับแก้ไข',
    pillClass: 'bg-[#FFEDD5] text-[#7C2D12] border-[#C2410C]/40',
  },
  PENDING: {
    label: 'รอพิจารณา',
    shortLabel: 'รอพิจารณา',
    pillClass: 'bg-slate-100 text-[#64748B] border-[#CBD5E1]',
  },
};

export const ROLE_META = {
  student: { label: 'นักเรียน/นักศึกษา', home: '/student' },
  advisor: { label: 'ครูที่ปรึกษา', home: '/advisor' },
  parent: { label: 'ผู้ปกครอง', home: '/parent' },
  company: { label: 'สถานประกอบการ', home: '/company' },
  dve_staff: { label: 'เจ้าหน้าที่ทวิภาคี', home: '/dve' },
  admin: { label: 'ผู้ดูแลระบบ', home: '/admin' },
};

export const DOCUMENT_TYPE_LABELS = {
  REQUEST_FORM: 'ใบคำร้องขอฝึกงาน / ฝึกอาชีพ',
  CONTRACT: 'สัญญาการฝึกงาน / ฝึกอาชีพ',
  REFERRAL_LETTER: 'หนังสือส่งตัวนักศึกษาฝึกงาน',
};
