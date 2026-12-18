'use client';

import BrandLogo from '@/components/BrandLogo';

export default function Footer() {
  return (
    <footer className="mt-8 border-t border-[#CBD5E1]/70 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" showText={false} />
          <span className="font-medium text-[#334155]">
            งานอาชีวศึกษาระบบทวิภาคี • วิทยาลัยเทคนิคชลบุรี (Chonburi Technical College)
          </span>
        </div>
        <p className="text-[#64748B]">
          ยื่นคำขอฝึกงานได้ไม่จำกัดครั้ง (ทีละ 1 บริษัท) • อนุมัติออนไลน์ครบ 3 ด่านพร้อมออกเอกสาร PDF
        </p>
      </div>
    </footer>
  );
}
