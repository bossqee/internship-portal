'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MapPin, Users, Calendar, Search, Sparkles, RotateCcw } from 'lucide-react';
import { SlidingNumber } from '@animate-ui/react/primitives/texts/sliding-number';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { CardGridSkeleton } from '@/components/ui/loading-skeleton';
import { apiFetch } from '@/lib/api';
import DepartmentCombobox from '@/components/DepartmentCombobox';
import ProvinceCombobox from '@/components/ProvinceCombobox';

const QUICK_CHIPS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'industrial', label: 'สายช่างอุตสาหกรรม' },
  { key: 'tech', label: 'สายเทคโนโลยีและพาณิชยกรรม' },
  { key: 'allowance', label: 'มีเบี้ยเลี้ยง' },
  { key: 'dorm', label: 'มีที่พัก' },
];

function PostingsContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialDept = searchParams.get('departmentId') || '';

  const [departments, setDepartments] = useState([]);
  const [postings, setPostings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState(initialQ);
  const [departmentId, setDepartmentId] = useState(initialDept);
  const [province, setProvince] = useState('');
  const [quickChip, setQuickChip] = useState('all');

  useEffect(() => {
    apiFetch('/api/departments')
      .then((rows) => setDepartments(rows || []))
      .catch(() => {});
  }, []);

  async function loadPostings(filters = {}) {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (filters.q) qs.set('q', filters.q);
      if (filters.departmentId) qs.set('departmentId', filters.departmentId);
      if (filters.province) qs.set('province', filters.province);
      const query = qs.toString();
      const rows = await apiFetch(`/api/postings${query ? `?${query}` : ''}`);
      setPostings(rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setQ(initialQ);
    setDepartmentId(initialDept);
    loadPostings({ q: initialQ, departmentId: initialDept });
  }, [initialQ, initialDept]);

  function handleFilterSubmit(e) {
    e.preventDefault();
    loadPostings({ q: q.trim(), departmentId, province: province.trim() });
  }

  const hasActiveFilter = Boolean(q.trim() || departmentId || province.trim() || quickChip !== 'all');

  function handleResetFilters() {
    setQ('');
    setDepartmentId('');
    setProvince('');
    setQuickChip('all');
    loadPostings({});
  }

  const filteredPostings = useMemo(() => {
    if (quickChip === 'all') return postings;
    return postings.filter((item) => {
      const deptText = `${item.department_name || ''} ${item.department_code || ''}`.toLowerCase();
      const perkText = `${item.allowance_info || ''} ${item.description || ''} ${item.requirements || ''}`.toLowerCase();
      if (quickChip === 'industrial') {
        return !deptText.includes('สารสนเทศ') && !deptText.includes('คอมพิวเตอร์') && !deptText.includes('โลจิสติกส์') && !deptText.includes('บัญชี') && !deptText.includes('การตลาด');
      }
      if (quickChip === 'tech') {
        return deptText.includes('สารสนเทศ') || deptText.includes('คอมพิวเตอร์') || deptText.includes('โลจิสติกส์') || deptText.includes('ดิจิทัล') || deptText.includes('บัญชี') || deptText.includes('การตลาด');
      }
      if (quickChip === 'allowance') {
        return perkText.includes('เบี้ยเลี้ยง') || perkText.includes('บาท') || perkText.includes('ค่าตอบแทน');
      }
      if (quickChip === 'dorm') {
        return perkText.includes('ที่พัก') || perkText.includes('หอพัก');
      }
      return true;
    });
  }, [postings, quickChip]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#006B5E] sm:text-2xl">
              ค้นหาสถานที่ฝึกงาน วิทยาลัยเทคนิคชลบุรี
            </h1>
            <p className="mt-1 text-sm text-[#334155]">
              ศูนย์รวมประกาศรับสมัครฝึกงานจากสถานประกอบการที่ผ่านการยืนยันตัวตน สำหรับนักเรียนระดับ ปวช. และ ปวส.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-semibold text-[#003D35]">
            <Sparkles className="h-3.5 w-3.5" />
            ภาคเรียน 2/2569 (เปิดรับอยู่)
          </span>
        </div>

        <form onSubmit={handleFilterSubmit} className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ตำแหน่ง / บริษัท / จังหวัด / สาขา"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B]"
            />
          </div>
          <DepartmentCombobox
            departments={departments}
            value={departmentId}
            onChange={(val) => {
              setDepartmentId(val);
              loadPostings({ q: q.trim(), departmentId: val, province: province.trim() });
            }}
            allowAll
            allLabel="ทุกสาขาวิชา (14 สาขา)"
          />
          <ProvinceCombobox
            value={province}
            onChange={(val) => {
              setProvince(val);
              loadPostings({ q: q.trim(), departmentId, province: val });
            }}
            allowAll
          />
          <ActionButton type="submit" variant="primary" size="md" loading={loading} className="w-full">
            ค้นหาประกาศ
          </ActionButton>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <span className="text-xs font-semibold text-[#64748B]">ตัวกรองด่วน:</span>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setQuickChip(chip.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                quickChip === chip.key
                  ? 'bg-[#006B5E] text-white shadow-sm'
                  : 'border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#006B5E] hover:bg-[#EDF5F3]'
              }`}
            >
              {chip.label}
            </button>
          ))}
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#C2410C] transition-colors hover:bg-[#FFEDD5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              ล้างตัวกรอง
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">ประกาศรับสมัครฝึกงานที่เปิดอยู่</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#CCFBF1] px-3 py-0.5 font-mono text-xs font-semibold text-[#003D35]">
            <SlidingNumber number={filteredPostings.length} /> ประกาศ
          </span>
        </div>
        <p className="text-xs text-[#64748B]">แสดงเฉพาะสถานประกอบการที่ผ่านการยืนยันจากงานทวิภาคีแล้ว</p>
      </div>

      {error ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">{error}</div>
      ) : null}

      {loading ? (
        <CardGridSkeleton count={4} />
      ) : filteredPostings.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-8 text-center text-sm text-[#64748B]">
          <p>ยังไม่มีประกาศรับสมัครฝึกงานที่ตรงกับเงื่อนไข</p>
          {hasActiveFilter ? (
            <ActionButton type="button" variant="outline" size="sm" onClick={handleResetFilters} className="mt-3">
              ล้างตัวกรองทั้งหมด
            </ActionButton>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredPostings.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm transition-colors hover:border-[#006B5E]/45"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#CCFBF1] px-3 py-0.5 text-xs font-semibold text-[#003D35]">
                    {item.department_name}
                  </span>
                  <span className="font-mono text-xs text-[#64748B]">
                    ภาคเรียน {item.semester}/{item.academic_year}
                  </span>
                </div>
                <h2 className="font-display mt-3 text-lg font-semibold text-[#0F172A]">{item.title}</h2>
                <p className="text-sm font-medium text-[#334155]">{item.company_name}</p>

                <div className="mt-3 space-y-1.5 text-xs text-[#334155]">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#006B5E]" />
                    {item.work_location} ({item.province})
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#006B5E]" />
                    รับ {item.slots} อัตรา (ว่าง{' '}
                    <span className="font-semibold text-[#15803D]">{item.remaining_slots}</span> อัตรา)
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#006B5E]" />
                    ปิดรับสมัคร: <span className="font-mono">{item.application_deadline}</span>
                  </p>
                </div>

                {item.allowance_info ? (
                  <div className="mt-3">
                    <span className="inline-flex rounded-full bg-[#FFEDD5] px-2.5 py-0.5 text-xs font-semibold text-[#7C2D12]">
                      {item.allowance_info}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3">
                <ActionLink href={`/postings/${item.id}`} variant="primary" size="sm">
                  ดูรายละเอียด / สมัคร
                </ActionLink>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PostingsPage() {
  return (
    <Suspense fallback={<CardGridSkeleton count={4} />}>
      <PostingsContent />
    </Suspense>
  );
}
