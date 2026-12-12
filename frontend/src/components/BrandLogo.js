'use client';

import { cn } from '@/lib/utils';

const SIZE_MAP = {
  sm: {
    box: 'h-9 w-9',
    title: 'text-sm',
    subtitle: 'text-[11px]',
  },
  md: {
    box: 'h-11 w-11',
    title: 'text-sm sm:text-base',
    subtitle: 'text-xs',
  },
  lg: {
    box: 'h-14 w-14',
    title: 'text-base sm:text-lg',
    subtitle: 'text-xs',
  },
};

export default function BrandLogo({
  size = 'md',
  showText = true,
  subtitle = 'ระบบจัดหาสถานที่ฝึกงานและทวิภาคี',
  inverted = false,
  className = '',
}) {
  const s = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-sm ring-1 transition-colors',
          inverted ? 'ring-white/40' : 'ring-[#006B5E]/25 group-hover:ring-[#006B5E]',
          s.box
        )}
      >
        <img
          src="/ctc-logo.png"
          alt="ตราวิทยาลัยเทคนิคชลบุรี"
          className="aui-icon h-full w-full rounded-full object-contain"
        />
      </span>
      {showText ? (
        <span className="leading-tight">
          <span
            className={cn(
              'font-display block font-semibold tracking-tight',
              inverted ? 'text-white' : 'text-[#0F172A]',
              s.title
            )}
          >
            วิทยาลัยเทคนิคชลบุรี
          </span>
          {subtitle ? (
            <span className={cn('block', inverted ? 'text-[#CCFBF1]' : 'text-[#64748B]', s.subtitle)}>
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
