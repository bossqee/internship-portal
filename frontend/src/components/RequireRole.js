'use client';

import { useAuth } from '@/lib/auth-context';
import { ROLE_META } from '@/lib/constants';
import { ActionLink } from '@/components/ui/action-button';
import { DashboardSkeleton } from '@/components/ui/loading-skeleton';

export default function RequireRole({ roles = [], children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <DashboardSkeleton kpiCount={3} />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 text-center shadow-sm">
        <h1 className="font-display text-lg font-semibold text-[#006B5E]">กรุณาเข้าสู่ระบบก่อนใช้งาน</h1>
        <p className="mt-1 text-sm text-[#334155]">หน้านี้สำหรับผู้ใช้งานที่เข้าสู่ระบบแล้วเท่านั้น</p>
        <ActionLink href="/login" variant="primary" size="md" className="mt-4">
          ไปหน้าเข้าสู่ระบบ
        </ActionLink>
      </div>
    );
  }

  if (roles.length > 0 && !roles.includes(user.role)) {
    const home = ROLE_META[user.role]?.home || '/';
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#DC2626]/30 bg-white p-6 text-center shadow-sm">
        <h1 className="font-display text-lg font-semibold text-[#DC2626]">ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="mt-1 text-sm text-[#334155]">
          บัญชีของคุณ ({ROLE_META[user.role]?.label || user.role}) ไม่มีสิทธิ์ใช้งานส่วนนี้
        </p>
        <ActionLink href={home} variant="primary" size="md" className="mt-4">
          กลับไปแดชบอร์ดของคุณ
        </ActionLink>
      </div>
    );
  }

  return children;
}
