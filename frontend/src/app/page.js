'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSignature,
  GraduationCap,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { HighlightText } from '@animate-ui/react/primitives/texts/highlight';
import { SlidingText } from '@animate-ui/react/primitives/texts/sliding';
import { Effect, Effects } from '@animate-ui/react/primitives/effects/effect';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { CardGridSkeleton, Skeleton } from '@/components/ui/loading-skeleton';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META } from '@/lib/constants';

const FALLBACK_DEPARTMENTS = [
  { id: 1, code: 'AUTO', name_th: 'ช่างยนต์ และเครื่องกล', open_postings: 0, open_slots: 0 },
  { id: 2, code: 'MACH', name_th: 'ช่างกลโรงงาน และเทคนิคการผลิต', open_postings: 0, open_slots: 0 },
  { id: 3, code: 'WELD', name_th: 'ช่างเชื่อมโลหะ และตรวจสอบทดสอบงานเชื่อม', open_postings: 0, open_slots: 0 },
  { id: 4, code: 'ELEC', name_th: 'ช่างไฟฟ้ากำลัง', open_postings: 0, open_slots: 0 },
  { id: 5, code: 'ELTR', name_th: 'ช่างอิเล็กทรอนิกส์', open_postings: 0, open_slots: 0 },
  { id: 6, code: 'COMP', name_th: 'ช่างเทคนิคคอมพิวเตอร์', open_postings: 0, open_slots: 0 },
  { id: 7, code: 'CONS', name_th: 'ช่างก่อสร้าง', open_postings: 0, open_slots: 0 },
  { id: 8, code: 'ARCH', name_th: 'ช่างเทคนิคสถาปัตยกรรม', open_postings: 0, open_slots: 0 },
  { id: 9, code: 'IT', name_th: 'ช่างเทคโนโลยีสารสนเทศ', open_postings: 0, open_slots: 0 },
  { id: 10, code: 'RAIL', name_th: 'ช่างเทคนิคควบคุม และซ่อมบำรุงระบบขนส่งทางราง', open_postings: 0, open_slots: 0 },
  { id: 11, code: 'MECH', name_th: 'ช่างเมคคาทรอนิกส์ และหุ่นยนต์', open_postings: 0, open_slots: 0 },
  { id: 12, code: 'LOGI', name_th: 'การจัดการโลจิสติกส์', open_postings: 0, open_slots: 0 },
  { id: 13, code: 'BTEC', name_th: 'เทคนิคพื้นฐาน', open_postings: 0, open_slots: 0 },
  { id: 14, code: 'BTECH', name_th: 'เทคโนโลยีพื้นฐาน', open_postings: 0, open_slots: 0 },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'ยื่นคำขอ + แนบเรซูเม่ PDF',
    desc: 'นักเรียนค้นหาประกาศตามสาขา กรอกคำขอ และวาดลายเซ็นออนไลน์ได้ทันที',
    icon: GraduationCap,
  },
  {
    step: '02',
    title: 'ครูที่ปรึกษา + ผู้ปกครองอนุมัติ',
    desc: 'ครูที่ปรึกษาประจำห้องและผู้ปกครองตรวจสอบ แก้ไขเบื้องต้น และลงนามพร้อมกัน',
    icon: Users,
  },
  {
    step: '03',
    title: 'สถานประกอบการตอบรับ',
    desc: 'สถานประกอบการที่ยืนยันแล้วพิจารณาเรซูเม่ PDF และกดตอบรับพร้อมลายเซ็น',
    icon: Building2,
  },
  {
    step: '04',
    title: 'งานทวิภาคีออกเอกสาร 3 ฉบับ',
    desc: 'สร้างใบคำร้อง สัญญาฝึกงาน และหนังสือส่งตัว PDF ออนไลน์ ไม่ต้องเดินทาง',
    icon: FileSignature,
  },
];

const DEPT_CHIPS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'industrial', label: 'สายช่างอุตสาหกรรม' },
  { key: 'tech', label: 'สายเทคโนโลยี / บริหาร' },
];

const TECH_CODES = new Set(['COMP', 'IT', 'LOGI', 'BTECH']);

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();

  const [keyword, setKeyword] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [deptChip, setDeptChip] = useState('all');
  const [stats, setStats] = useState(null);
  const [latestPostings, setLatestPostings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      apiFetch('/api/reports/public-stats', { cacheTtl: 20000 }).catch(() => null),
      apiFetch('/api/postings', { cacheTtl: 20000 }).catch(() => []),
    ])
      .then(([statData, postRows]) => {
        if (!mounted) return;
        if (statData) setStats(statData);
        if (Array.isArray(postRows)) setLatestPostings(postRows.slice(0, 4));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const departmentRows = useMemo(
    () => (stats?.by_department?.length ? stats.by_department : FALLBACK_DEPARTMENTS),
    [stats]
  );

  const filteredDepartments = useMemo(() => {
    const q = deptFilter.trim().toLowerCase();
    return departmentRows.filter((d) => {
      const code = String(d.code || '').toUpperCase();
      const matchesChip =
        deptChip === 'all' ||
        (deptChip === 'tech' &&
          (TECH_CODES.has(code) ||
            d.name_th.includes('สารสนเทศ') ||
            d.name_th.includes('คอมพิวเตอร์') ||
            d.name_th.includes('โลจิสติกส์'))) ||
        (deptChip === 'industrial' && !TECH_CODES.has(code));
      const matchesText = !q || d.name_th.toLowerCase().includes(q) || code.toLowerCase().includes(q);
      return matchesChip && matchesText;
    });
  }, [departmentRows, deptFilter, deptChip]);

  const maxSlots = Math.max(1, ...departmentRows.map((d) => Number(d.open_slots || 0)));

  function handleSearch(e) {
    e.preventDefault();
    const q = keyword.trim();
    router.push(q ? `/postings?q=${encodeURIComponent(q)}` : '/postings');
  }

  const kpiCards = [
    {
      label: 'สถานประกอบการยืนยันแล้ว',
      value: Number(stats?.verified_companies ?? 0),
      unit: 'แห่ง',
      icon: Building2,
      accent: 'text-[#006B5E] bg-[#CCFBF1]',
    },
    {
      label: 'ประกาศเปิดรับสมัคร',
      value: Number(stats?.open_postings ?? 0),
      unit: 'ตำแหน่ง',
      icon: ClipboardCheck,
      accent: 'text-[#15803D] bg-emerald-100',
    },
    {
      label: 'อัตราที่นั่งว่างทั้งหมด',
      value: Number(stats?.total_open_slots ?? 0),
      unit: 'อัตรา',
      icon: Users,
      accent: 'text-[#C2410C] bg-[#FFEDD5]',
    },
    {
      label: 'สาขาวิชาที่เปิดสอน',
      value: Number(stats?.departments_count ?? departmentRows.length),
      unit: 'สาขา',
      icon: Layers,
      accent: 'text-[#0284C7] bg-sky-100',
    },
    {
      label: 'อนุมัติฝึกงานสำเร็จแล้ว',
      value: Number(stats?.approved_internships ?? 0),
      unit: 'ราย',
      icon: CheckCircle2,
      accent: 'text-[#7C3AED] bg-violet-100',
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Stitch Industrial Teal Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#004D43]/25 bg-gradient-to-br from-[#006B5E] via-[#0F766E] to-[#003D35] p-6 text-white shadow-md sm:p-8">
        <div className="bg-blueprint-grid pointer-events-none absolute inset-0 opacity-70" />

        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-medium text-[#CCFBF1]">
              <Sparkles className="h-3.5 w-3.5 text-[#FFEDD5]" />
              ระบบบริหารจัดการฝึกงานและทวิภาคีออนไลน์ • ภาคเรียน 2/2569
            </div>

            <h1 className="font-display mt-3.5 text-2xl font-semibold leading-snug tracking-tight sm:text-4xl">
              ศูนย์รวมข้อมูลสถานประกอบการ{' '}
              <HighlightText
                text="จัดหาสถานที่ฝึกงาน"
                className="rounded-lg bg-gradient-to-r from-[#C2410C]/90 to-[#EA580C]/90 px-2.5 py-0.5 text-white"
              />{' '}
              และเอกสารออนไลน์
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#CCFBF1]/95 sm:text-base">
              เชื่อมโยงนักเรียน ครูที่ปรึกษา ผู้ปกครอง สถานประกอบการ และงานทวิภาคีวิทยาลัยเทคนิคชลบุรีในที่เดียว
              ลงนามและออกเอกสาร PDF 3 ฉบับได้ทันทีโดยไม่ต้องเดินทาง
            </p>

            <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[#64748B]" />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="ค้นหาตำแหน่งงาน ชื่อบริษัท หรือพื้นที่ปฏิบัติงาน..."
                  className="h-12 w-full rounded-full border border-white/25 bg-white pl-11 pr-5 text-sm text-[#0F172A] placeholder:text-[#64748B] shadow-sm"
                />
              </div>
              <ActionButton type="submit" variant="tertiary" size="lg" className="shrink-0">
                <SlidingText text="ค้นหาที่ฝึกงาน" />
                <ArrowRight className="h-4 w-4" />
              </ActionButton>
            </form>

            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              {user && ROLE_META[user.role] ? (
                <ActionLink href={ROLE_META[user.role].home} variant="white" size="md">
                  ไปยังแดชบอร์ด ({ROLE_META[user.role].label})
                </ActionLink>
              ) : (
                <ActionLink href="/login" variant="white" size="md">
                  เข้าสู่ระบบ 6 บทบาท
                </ActionLink>
              )}
              <ActionLink href="/register/parent" variant="ghostLight" size="md">
                ลงทะเบียนผู้ปกครอง
              </ActionLink>
              <ActionLink href="/register/company" variant="ghostLight" size="md">
                ลงทะเบียนสถานประกอบการ
              </ActionLink>
            </div>
          </div>

          {/* Right Live Status Summary Card */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <p className="font-display text-sm font-semibold text-white">สถานะระบบทวิภาคี • ภาคเรียน 2/2569</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#CCFBF1]">
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                  ออนไลน์
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: 'ตำแหน่งเปิดรับ', val: Number(stats?.open_postings ?? 0) },
                  { label: 'ที่นั่งว่างทั้งหมด', val: Number(stats?.total_open_slots ?? 0) },
                  { label: 'สาขาวิชาที่เปิดสอน', val: Number(stats?.departments_count ?? departmentRows.length) },
                  { label: 'อนุมัติครบถ้วน', val: Number(stats?.approved_internships ?? 0) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-white/10 p-3.5">
                    <p className="text-xs text-[#CCFBF1]">{item.label}</p>
                    {loading && !stats ? (
                      <div className="mt-2 h-7 w-14 animate-pulse rounded-lg bg-white/20" />
                    ) : (
                      <p className="font-display mt-1 text-2xl font-bold tabular-nums">
                        <CountingNumber number={item.val} thousandSeparator="," />
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-white/15 bg-[#003D35]/70 p-3 text-xs text-[#CCFBF1]">
                <p className="flex items-center gap-1.5 font-semibold text-white">
                  <FileCheck2 className="h-4 w-4 text-[#FFEDD5]" />
                  เอกสารออนไลน์ 3 ฉบับ (PDF ทันทีเมื่ออนุมัติ)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5">1. ใบคำร้องขอฝึกงาน</span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5">2. สัญญาฝึกงาน</span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5">3. หนังสือส่งตัว</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live DVE KPI Dashboard */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#006B5E]">ภาพรวมข้อมูลทวิภาคีและการฝึกงาน</h2>
            <p className="text-sm text-[#334155]">สรุปสถิติแบบเรียลไทม์จากฐานข้อมูลวิทยาลัยเทคนิคชลบุรี</p>
          </div>
          <Link href="/postings" className="text-sm font-semibold text-[#006B5E] hover:text-[#008575] hover:underline">
            ดูประกาศทั้งหมด →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Effects fade slide={{ direction: 'up', offset: 14 }} inView inViewOnce holdDelay={50} className="h-full">
            {kpiCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="flex h-full flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm transition-colors hover:border-[#006B5E]/50"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                      <Icon className="aui-icon h-5 w-5" />
                    </span>
                    <span className="text-xs font-medium text-[#64748B]">{card.unit}</span>
                  </div>
                  <div className="mt-4">
                    {loading && !stats ? (
                      <Skeleton className="h-8 w-16" />
                    ) : (
                      <p className="font-display text-3xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                        <CountingNumber
                          number={card.value}
                          inView
                          inViewOnce
                          thousandSeparator=","
                          delay={idx * 60}
                        />
                      </p>
                    )}
                    <p className="mt-1 text-xs font-medium text-[#334155]">{card.label}</p>
                  </div>
                </div>
              );
            })}
          </Effects>
        </div>
      </section>

      {/* 14 Real Departments Interactive Board */}
      <Effect fade slide={{ direction: 'up', offset: 14 }} inView inViewOnce>
        <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-[#006B5E]">
                  สาขาวิชาที่เปิดสอน • วิทยาลัยเทคนิคชลบุรี
                </h2>
                <span className="rounded-full bg-[#CCFBF1] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#003D35]">
                  {departmentRows.length} สาขาวิชา
                </span>
              </div>
              <p className="mt-1 text-sm text-[#334155]">
                เลือกกลุ่มสาขาหรือพิมพ์ค้นหา แล้วคลิกเพื่อดูประกาศรับสมัครฝึกงานเฉพาะสาขานั้น
              </p>
            </div>
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                placeholder="พิมพ์กรองสาขา (เช่น คอม, ยนต์, IT)..."
                className="h-10 w-full rounded-full border border-[#CBD5E1] bg-[#F4F8F7] pl-9 pr-9 text-sm text-[#0F172A] placeholder:text-[#64748B]"
              />
              {deptFilter ? (
                <button
                  type="button"
                  onClick={() => setDeptFilter('')}
                  aria-label="ล้างคำค้นหาสาขา"
                  className="absolute right-3 top-2.5 rounded-full p-0.5 text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B]">กลุ่มสาขา:</span>
            {DEPT_CHIPS.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setDeptChip(chip.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  deptChip === chip.key
                    ? 'bg-[#006B5E] text-white shadow-sm'
                    : 'border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#006B5E] hover:bg-[#EDF5F3]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {loading && !stats ? (
            <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredDepartments.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B] md:col-span-2">
                  ไม่พบสาขาวิชาที่ตรงกับ &ldquo;{deptFilter}&rdquo;
                </p>
              ) : (
                filteredDepartments.map((dept) => {
                  const slots = Number(dept.open_slots || 0);
                  const pct = slots > 0 ? Math.max(12, Math.round((slots / maxSlots) * 100)) : 4;
                  return (
                    <Link
                      key={dept.id || dept.code}
                      href={`/postings?departmentId=${dept.id}`}
                      className="group flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-[#CBD5E1]/70 bg-[#F4F8F7]/60 px-3 py-3 transition-colors hover:border-[#006B5E]/50 hover:bg-[#EDF5F3] sm:gap-3 sm:px-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-md bg-[#CCFBF1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003D35]">
                            {dept.code}
                          </span>
                          <span className="truncate text-sm font-semibold text-[#0F172A] group-hover:text-[#006B5E]">
                            {dept.name_th}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2EFEC]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#006B5E] to-[#C2410C]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                            slots > 0 ? 'bg-emerald-100 text-[#15803D]' : 'bg-slate-100 text-[#64748B]'
                          }`}
                        >
                          {slots > 0 ? `ว่าง ${slots} อัตรา` : 'ยังไม่เปิดรับ'}
                        </span>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">{dept.open_postings || 0} ประกาศ</p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          )}
        </section>
      </Effect>

      {/* 4-Step Online Workflow */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#006B5E]">ขั้นตอนการยื่นฝึกงานและออกเอกสารออนไลน์</h2>
          <p className="text-sm text-[#334155]">ครบทั้งการอนุมัติ 3 ด่าน และการลงนามเอกสาร PDF 3 ฉบับโดยไม่ต้องเดินทาง</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Effects fade slide={{ direction: 'up', offset: 14 }} inView inViewOnce holdDelay={60} className="h-full">
            {WORKFLOW_STEPS.map((w) => {
              const Icon = w.icon;
              return (
                <div
                  key={w.step}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm transition-colors hover:border-[#006B5E]/50"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#006B5E] text-white shadow-sm">
                        <Icon className="aui-icon h-5 w-5" />
                      </span>
                      <span className="rounded-full bg-[#FFEDD5] px-3 py-1 font-mono text-xs font-semibold text-[#7C2D12]">
                        ขั้นที่ {w.step}
                      </span>
                    </div>
                    <h3 className="font-display mt-4 text-base font-semibold text-[#0F172A]">{w.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">{w.desc}</p>
                  </div>
                  <div className="mt-4 h-1 w-12 rounded-full bg-gradient-to-r from-[#006B5E] to-[#C2410C]" />
                </div>
              );
            })}
          </Effects>
        </div>
      </section>

      {/* Latest Postings Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#006B5E]">ประกาศรับสมัครฝึกงานล่าสุด</h2>
          <Link href="/postings" className="text-sm font-semibold text-[#006B5E] hover:text-[#008575] hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>

        {loading && latestPostings.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : latestPostings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {latestPostings.map((item) => (
              <div
                key={item.id}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm transition-colors hover:border-[#006B5E]/45"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#CCFBF1] px-3 py-0.5 text-xs font-semibold text-[#003D35]">
                      {item.department_name}
                    </span>
                    <span className="text-xs font-semibold text-[#15803D]">
                      ว่าง {item.remaining_slots}/{item.slots} อัตรา
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-base font-semibold text-[#0F172A]">{item.title}</h3>
                  <p className="text-sm font-medium text-[#334155]">{item.company_name}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#64748B]">
                    <MapPin className="h-3.5 w-3.5 text-[#006B5E]" />
                    {item.work_location} ({item.province})
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-[#64748B]">
                    ภาคเรียน {item.semester}/{item.academic_year}
                  </span>
                  <ActionLink href={`/postings/${item.id}`} variant="primary" size="sm">
                    ดูรายละเอียด / สมัคร
                  </ActionLink>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
