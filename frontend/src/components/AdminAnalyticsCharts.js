'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Building2, PieChart, TrendingUp } from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { APPLICATION_STATUS_META } from '@/lib/constants';

const STATUS_COLORS = {
  APPROVED_COMPLETED: '#15803D',
  PENDING_DVE: '#006B5E',
  PENDING_COMPANY: '#0284C7',
  PENDING_ADVISOR_PARENT: '#D97706',
  REVISION_REQUESTED: '#C2410C',
  REJECTED: '#DC2626',
  CANCELLED: '#94A3B8',
  DRAFT: '#CBD5E1',
};

function StatusDonutChart({ byStatus = [] }) {
  const [hovered, setHovered] = useState(null);

  const items = useMemo(() => {
    const valid = byStatus
      .map((s) => ({
        status: s.status,
        label: APPLICATION_STATUS_META[s.status]?.label || s.status,
        total: Number(s.total || 0),
        color: STATUS_COLORS[s.status] || '#64748B',
      }))
      .filter((s) => s.total > 0)
      .sort((a, b) => b.total - a.total);
    return valid;
  }, [byStatus]);

  const grandTotal = items.reduce((acc, i) => acc + i.total, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = items.map((item) => {
    const pct = grandTotal > 0 ? item.total / grandTotal : 0;
    const dashLength = pct * circumference;
    const seg = {
      ...item,
      pct: Math.round(pct * 100),
      dashArray: `${dashLength} ${circumference - dashLength}`,
      dashOffset: -cumulativeOffset,
    };
    cumulativeOffset += dashLength;
    return seg;
  });

  const activeItem = segments.find((s) => s.status === hovered) || null;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#0F172A]">
            <PieChart className="h-4 w-4 text-[#006B5E]" />
            สัดส่วนสถานะคำขอฝึกงาน
          </h3>
          <p className="text-xs text-[#64748B]">แผนภูมิโดนัทแสดงภาพรวมคำขอทุกขั้นตอน</p>
        </div>
        <span className="rounded-full bg-[#EDF5F3] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#006B5E]">
          รวม {grandTotal} คำขอ
        </span>
      </div>

      {grandTotal === 0 ? (
        <p className="py-12 text-center text-sm text-[#64748B]">ยังไม่มีข้อมูลคำขอฝึกงานในระบบ</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
          <div className="relative mx-auto flex h-44 w-44 items-center justify-center sm:col-span-5">
            <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label="แผนภูมิโดนัทสถานะคำขอฝึกงาน">
              <circle cx="80" cy="80" r={radius} fill="none" stroke="#EDF5F3" strokeWidth="22" />
              {segments.map((seg) => (
                <circle
                  key={seg.status}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hovered === seg.status ? 26 : 22}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-[stroke-width,opacity]"
                  opacity={hovered && hovered !== seg.status ? 0.45 : 1}
                  onMouseEnter={() => setHovered(seg.status)}
                  onMouseLeave={() => setHovered(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-2xl font-bold text-[#0F172A]">
                {activeItem ? activeItem.total : <CountingNumber number={grandTotal} />}
              </span>
              <span className="max-w-[90px] truncate text-[11px] font-medium text-[#64748B]">
                {activeItem ? `${activeItem.pct}%` : 'คำขอทั้งหมด'}
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-2 sm:col-span-7">
            {segments.map((seg) => (
              <div
                key={seg.status}
                onMouseEnter={() => setHovered(seg.status)}
                onMouseLeave={() => setHovered(null)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                  hovered === seg.status ? 'bg-[#EDF5F3]' : 'hover:bg-[#F4F8F7]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
                  <span className="truncate font-medium text-[#334155]">{seg.label}</span>
                </span>
                <span className="shrink-0 font-mono font-semibold text-[#0F172A]">
                  {seg.total} ({seg.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DepartmentSlotsBarChart({ postingDepts = [] }) {
  const [hoveredCode, setHoveredCode] = useState(null);

  const topDepts = useMemo(
    () =>
      [...postingDepts]
        .filter((d) => Number(d.total_slots || 0) > 0)
        .sort((a, b) => Number(b.total_slots || 0) - Number(a.total_slots || 0))
        .slice(0, 8),
    [postingDepts]
  );

  const maxSlots = Math.max(1, ...topDepts.map((d) => Number(d.total_slots || 0)));
  const activeDept = topDepts.find((d) => d.code === hoveredCode) || topDepts[0] || null;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#0F172A]">
            <BarChart3 className="h-4 w-4 text-[#006B5E]" />
            อัตราเปิดรับ vs ที่นั่งว่าง (Top 8 สาขา)
          </h3>
          <p className="text-xs text-[#64748B]">ชี้ที่แท่งกราฟเพื่อดูชื่อสาขาและจำนวนที่รับแล้ว</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#006B5E]" />
            ที่นั่งว่าง
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#C2410C]" />
            รับแล้ว
          </span>
        </div>
      </div>

      {topDepts.length === 0 ? (
        <p className="py-12 text-center text-sm text-[#64748B]">ยังไม่มีประกาศเปิดรับสมัคร</p>
      ) : (
        <>
          <div className="mt-5 flex h-44 items-end gap-1 border-b border-slate-200 pb-2 pt-4 sm:gap-2">
            {topDepts.map((d) => {
              const openH = Math.max(6, Math.round((Number(d.open_slots || 0) / maxSlots) * 100));
              const filledH =
                Number(d.filled_slots || 0) > 0
                  ? Math.max(8, Math.round((Number(d.filled_slots || 0) / maxSlots) * 100))
                  : 0;
              const isSelected = activeDept?.code === d.code;
              return (
                <button
                  key={d.code}
                  type="button"
                  onMouseEnter={() => setHoveredCode(d.code)}
                  onFocus={() => setHoveredCode(d.code)}
                  className={`group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-t-xl px-0.5 pt-1 transition-colors sm:px-1 ${
                    isSelected ? 'bg-[#EDF5F3]' : 'hover:bg-[#F4F8F7]'
                  }`}
                >
                  <span className="font-mono text-[10px] font-bold text-[#006B5E]">{d.total_slots}</span>
                  <div className="flex h-28 w-full max-w-[34px] items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 rounded-t-md bg-[#006B5E] transition-[height]"
                      style={{ height: `${openH}%` }}
                      title={`ว่าง ${d.open_slots}`}
                    />
                    <div
                      className="w-1/2 rounded-t-md bg-[#C2410C] transition-[height]"
                      style={{ height: `${filledH}%` }}
                      title={`รับแล้ว ${d.filled_slots}`}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-[#334155]">{d.code}</span>
                </button>
              );
            })}
          </div>

          {activeDept ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F8F7] px-3.5 py-2 text-xs">
              <span className="font-semibold text-[#0F172A]">
                <span className="mr-1.5 font-mono text-[#006B5E]">{activeDept.code}</span>
                {activeDept.name_th}
              </span>
              <span className="font-mono text-[#334155]">
                เปิดรับ {activeDept.total_slots} • ว่าง <strong className="text-[#006B5E]">{activeDept.open_slots}</strong> •
                รับแล้ว <strong className="text-[#C2410C]">{activeDept.filled_slots}</strong>
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function DepartmentConversionChart({ byDepartment = [] }) {
  const rows = useMemo(
    () =>
      [...byDepartment]
        .sort((a, b) => Number(b.total_applications || 0) - Number(a.total_applications || 0))
        .slice(0, 7),
    [byDepartment]
  );

  const maxApps = Math.max(1, ...rows.map((r) => Number(r.total_applications || 0)));

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#0F172A]">
          <TrendingUp className="h-4 w-4 text-[#006B5E]" />
          ความคืบหน้าการอนุมัติแยกตามสาขาวิชา
        </h3>
        <p className="text-xs text-[#64748B]">เปรียบเทียบคำขอทั้งหมดเทียบกับที่อนุมัติออกเอกสาร PDF แล้ว</p>
      </div>

      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-[#64748B]">ยังไม่มีข้อมูลคำขอแยกตามสาขาวิชา</p>
      ) : (
        <div className="mt-4 space-y-3">
          {rows.map((row) => {
            const total = Number(row.total_applications || 0);
            const approved = Number(row.approved_completed || 0);
            const totalWidth = Math.max(8, Math.round((total / maxApps) * 100));
            const approvedPct = total > 0 ? Math.round((approved / total) * 100) : 0;
            return (
              <div key={row.department_id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-semibold text-[#0F172A]">
                    <span className="mr-1.5 font-mono text-[#006B5E]">{row.code}</span>
                    {row.department_name}
                  </span>
                  <span className="shrink-0 font-mono text-[#334155]">
                    อนุมัติ <strong className="text-[#15803D]">{approved}</strong>/{total} ({approvedPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF5F3]">
                  <div className="relative h-full rounded-full bg-[#99F6E4]" style={{ width: `${totalWidth}%` }}>
                    <div
                      className="h-full rounded-full bg-[#006B5E]"
                      style={{ width: `${approvedPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProvinceCompaniesChart({ byProvince = [], companies = [] }) {
  const rows = useMemo(() => {
    if (byProvince.length > 0) return byProvince.slice(0, 8);
    const map = new Map();
    for (const c of companies) {
      const prov = c.province || 'ไม่ระบุจังหวัด';
      const cur = map.get(prov) || { province: prov, total: 0, verified: 0, unverified: 0 };
      cur.total += 1;
      if (c.is_verified) cur.verified += 1;
      else cur.unverified += 1;
      map.set(prov, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 8);
  }, [byProvince, companies]);

  const maxCount = Math.max(1, ...rows.map((r) => Number(r.total || 0)));

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-[#0F172A]">
            <Building2 className="h-4 w-4 text-[#006B5E]" />
            สถานประกอบการแยกตามจังหวัด (Top 8)
          </h3>
          <p className="text-xs text-[#64748B]">แสดงสัดส่วนบริษัทที่ยืนยันแล้วและรอยืนยันตัวตน</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#006B5E]" />
            ยืนยันแล้ว
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#C2410C]" />
            รอยืนยัน
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-[#64748B]">ยังไม่มีข้อมูลสถานประกอบการ</p>
      ) : (
        <div className="mt-4 space-y-3">
          {rows.map((r) => {
            const totalW = Math.max(10, Math.round((Number(r.total) / maxCount) * 100));
            const verifiedShare = r.total > 0 ? Math.round((Number(r.verified) / Number(r.total)) * 100) : 0;
            return (
              <div key={r.province} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">{r.province}</span>
                  <span className="font-mono text-[#334155]">
                    {r.total} แห่ง{' '}
                    {r.unverified > 0 ? (
                      <span className="text-[#C2410C]">(รอยืนยัน {r.unverified})</span>
                    ) : (
                      <span className="text-[#006B5E]">(ยืนยันครบ)</span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF5F3]">
                  <div className="flex h-full overflow-hidden rounded-full" style={{ width: `${totalW}%` }}>
                    <div className="h-full bg-[#006B5E]" style={{ width: `${verifiedShare}%` }} />
                    <div className="h-full bg-[#C2410C]" style={{ width: `${100 - verifiedShare}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminAnalyticsCharts({ summary, publicStats, companies = [] }) {
  const postingDepts = summary?.by_posting_dept?.length
    ? summary.by_posting_dept
    : publicStats?.by_department || [];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <StatusDonutChart byStatus={summary?.by_status || []} />
      <DepartmentSlotsBarChart postingDepts={postingDepts} />
      <DepartmentConversionChart byDepartment={summary?.by_department || []} />
      <ProvinceCompaniesChart byProvince={summary?.by_province || []} companies={companies} />
    </div>
  );
}
