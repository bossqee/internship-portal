'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ReducedMotionConfig,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';

export const THAI_PROVINCES = [
  'กระบี่',
  'กรุงเทพมหานคร',
  'กาญจนบุรี',
  'กาฬสินธุ์',
  'กำแพงเพชร',
  'ขอนแก่น',
  'จันทบุรี',
  'ฉะเชิงเทรา',
  'ชลบุรี',
  'ชัยนาท',
  'ชัยภูมิ',
  'ชุมพร',
  'เชียงราย',
  'เชียงใหม่',
  'ตรัง',
  'ตราด',
  'ตาก',
  'นครนายก',
  'นครปฐม',
  'นครพนม',
  'นครราชสีมา',
  'นครศรีธรรมราช',
  'นครสวรรค์',
  'นนทบุรี',
  'นราธิวาส',
  'น่าน',
  'บึงกาฬ',
  'บุรีรัมย์',
  'ปทุมธานี',
  'ประจวบคีรีขันธ์',
  'ปราจีนบุรี',
  'ปัตตานี',
  'พระนครศรีอยุธยา',
  'พะเยา',
  'พังงา',
  'พัทลุง',
  'พิจิตร',
  'พิษณุโลก',
  'เพชรบุรี',
  'เพชรบูรณ์',
  'แพร่',
  'ภูเก็ต',
  'มหาสารคาม',
  'มุกดาหาร',
  'แม่ฮ่องสอน',
  'ยโสธร',
  'ยะลา',
  'ร้อยเอ็ด',
  'ระนอง',
  'ระยอง',
  'ราชบุรี',
  'ลพบุรี',
  'ลำปาง',
  'ลำพูน',
  'เลย',
  'ศรีสะเกษ',
  'สกลนคร',
  'สงขลา',
  'สตูล',
  'สมุทรปราการ',
  'สมุทรสงคราม',
  'สมุทรสาคร',
  'สระแก้ว',
  'สระบุรี',
  'สิงห์บุรี',
  'สุโขทัย',
  'สุพรรณบุรี',
  'สุราษฎร์ธานี',
  'สุรินทร์',
  'หนองคาย',
  'หนองบัวลำภู',
  'อ่างทอง',
  'อำนาจเจริญ',
  'อุดรธานี',
  'อุตรดิตถ์',
  'อุทัยธานี',
  'อุบลราชธานี',
];

function normalizeProvinceQuery(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return '';
  if (['กทม', 'กทม.', 'bkk', 'bangkok'].includes(q)) return 'กรุงเทพ';
  return q;
}

function ProvinceComboboxInner({
  value = '',
  onChange,
  allowAll = true,
  allLabel = 'ทุกจังหวัด (77 จังหวัด)',
  placeholder = 'พิมพ์ชื่อจังหวัด (เช่น กรุงเทพ, ชลบุรี)...',
  disabled = false,
}) {
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const menuTransition = useTempoTransition(motionTransition.menu);
  const reduce = useShouldReduceMotion();

  const filtered = useMemo(() => {
    const q = normalizeProvinceQuery(query);
    if (!q) return THAI_PROVINCES;
    return THAI_PROVINCES.filter((prov) => prov.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function selectOption(nextVal) {
    if (onChange) onChange(nextVal);
    setOpen(false);
    setQuery('');
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (filtered.length > 0) {
        selectOption(filtered[0]);
      } else if (allowAll) {
        selectOption('');
      }
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((prev) => !prev);
          setTimeout(() => inputRef.current?.focus(), 30);
        }}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-left text-sm text-[#0F172A] transition-colors hover:border-[#006B5E] disabled:bg-slate-100"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <MapPin className="h-4 w-4 shrink-0 text-[#64748B]" />
          {value ? (
            <span className="truncate font-medium text-[#0F172A]">{value}</span>
          ) : allowAll ? (
            <span className="truncate text-[#334155]">{allLabel}</span>
          ) : (
            <span className="truncate text-[#64748B]">{placeholder}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {allowAll && value ? (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                selectOption('');
              }}
              className="rounded p-0.5 text-[#64748B] transition-colors hover:bg-[#EDF5F3] hover:text-[#006B5E]"
              aria-label="ล้างตัวเลือกจังหวัด"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <ChevronDown
            className={`h-4 w-4 text-[#64748B] transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, transform: reduce ? 'scale(1)' : 'scale(0.95)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: reduce ? 'scale(1)' : 'scale(0.95)' }}
            transition={menuTransition}
            style={{ transformOrigin: 'top center' }}
            className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded p-1 text-[#64748B] transition-colors hover:bg-[#EDF5F3] hover:text-[#006B5E]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <ul className="max-h-64 overflow-y-auto p-1 text-sm">
              {allowAll ? (
                <li>
                  <button
                    type="button"
                    onClick={() => selectOption('')}
                    className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                      !value
                        ? 'bg-[#EDF5F3] font-semibold text-[#006B5E]'
                        : 'text-[#334155] hover:bg-[#F4F8F7]'
                    }`}
                  >
                    <span>{allLabel}</span>
                    {!value ? <Check className="h-4 w-4 text-[#006B5E]" /> : null}
                  </button>
                </li>
              ) : null}

              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-[#64748B]">
                  ไม่พบจังหวัดที่ตรงกับ &ldquo;{query}&rdquo;
                </li>
              ) : (
                filtered.map((prov) => {
                  const isSelected = prov === value;
                  return (
                    <li key={prov}>
                      <button
                        type="button"
                        onClick={() => selectOption(prov)}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#EDF5F3] font-semibold text-[#006B5E]'
                            : 'text-[#334155] hover:bg-[#F4F8F7]'
                        }`}
                      >
                        <span className="truncate">{prov}</span>
                        {isSelected ? <Check className="h-4 w-4 shrink-0 text-[#006B5E]" /> : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default function ProvinceCombobox(props) {
  return (
    <ReducedMotionConfig>
      <ProvinceComboboxInner {...props} />
    </ReducedMotionConfig>
  );
}
