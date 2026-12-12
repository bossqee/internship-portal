'use client';

import { useEffect, useState } from 'react';
import { subscribeApiLoading } from '@/lib/api';
import { cn } from '@/lib/utils';

export function GlobalApiLoader() {
  const [activeCount, setActiveCount] = useState(0);

  useEffect(() => subscribeApiLoading(setActiveCount), []);

  if (activeCount <= 0) return null;

  return (
    <div
      role="progressbar"
      aria-label="กำลังโหลดข้อมูล"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-[#CCFBF1]/70"
    >
      <div className="h-full w-1/2 animate-[loading-bar_1.1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#006B5E] via-[#0F766E] to-[#C2410C]" />
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-xl bg-[#E2EFEC]/80', className)} />;
}

export function DashboardSkeleton({ kpiCount = 4 }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="กำลังโหลดข้อมูลแดชบอร์ด">
      <div className="rounded-2xl border border-[#CBD5E1]/70 bg-white p-6 shadow-sm">
        <Skeleton className="h-5 w-44 rounded-full" />
        <Skeleton className="mt-3 h-7 w-72 max-w-full" />
        <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      </div>

      <div className={cn('grid gap-4 sm:grid-cols-2', kpiCount === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
        {Array.from({ length: kpiCount }).map((_, idx) => (
          <div key={idx} className="rounded-2xl border border-[#CBD5E1]/70 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-4 w-12" />
            </div>
            <Skeleton className="mt-4 h-8 w-20" />
            <Skeleton className="mt-2 h-3.5 w-32" />
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-[#CBD5E1]/70 bg-white p-5 shadow-sm">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="กำลังโหลดรายการ">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-2xl border border-[#CBD5E1]/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-32 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="mt-3 h-6 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <div className="mt-4 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
            <Skeleton className="h-9 w-36 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="กำลังโหลดรายละเอียด">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="space-y-4 rounded-2xl border border-[#CBD5E1]/70 bg-white p-6 shadow-sm">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-16 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-[#CBD5E1]/70 bg-white p-6 shadow-sm">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}
