'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { spring, useTempoTransition } from '@animate-ui/react/utils/motion';
import {
  ChevronDown,
  CheckCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  UserCircle2,
  X,
} from 'lucide-react';
import { Bell } from '@/components/animate-ui/icons/bell';
import BrandLogo from '@/components/BrandLogo';
import { ActionLink } from '@/components/ui/action-button';
import { snackbar } from '@/components/ui/feedback-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth-context';
import { apiFetch } from '@/lib/api';
import { ROLE_META } from '@/lib/constants';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const highlightTransition = useTempoTransition(spring.highlight);

  const fetchNotifications = useCallback(
    (force = false) => {
      if (!user) {
        setNotifications([]);
        return;
      }
      if (force) setNotifLoading(true);
      apiFetch('/api/notifications', { noCache: force, cacheTtl: 20000 })
        .then((rows) => {
          if (Array.isArray(rows)) setNotifications(rows);
        })
        .catch(() => {})
        .finally(() => {
          if (force) setNotifLoading(false);
        });
    },
    [user]
  );

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const roleInfo = user ? ROLE_META[user.role] : null;

  const navItems = [
    { href: '/', label: 'ภาพรวมระบบ', active: pathname === '/', icon: null },
    { href: '/postings', label: 'ค้นหาที่ฝึกงาน', active: pathname.startsWith('/postings'), icon: Search },
    ...(user && roleInfo
      ? [
          {
            href: roleInfo.home,
            label: `แดชบอร์ด (${roleInfo.label})`,
            active: pathname.startsWith(roleInfo.home),
            icon: LayoutDashboard,
          },
        ]
      : []),
  ];

  async function markRead(notif) {
    if (!notif.is_read) {
      try {
        await apiFetch(`/api/notifications/${notif.id}/read`, { method: 'PATCH' });
        setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: 1 } : n)));
      } catch (_err) {}
    }
    if (notif.related_application_id) {
      router.push(`/applications/${notif.related_application_id}`);
    }
  }

  async function markAllRead() {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      snackbar.success('ทำเครื่องหมายอ่านการแจ้งเตือนทั้งหมดแล้ว');
    } catch (_err) {}
  }

  function handleLogout() {
    logout();
    setMenuOpen(false);
    snackbar.info('ออกจากระบบเรียบร้อยแล้ว');
    router.push('/login');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#CBD5E1]/80 bg-white/95 backdrop-blur-md">
      <div className="h-1 w-full bg-gradient-to-r from-[#006B5E] via-[#0F766E] to-[#C2410C]" />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative inline-flex h-10 items-center gap-1.5 rounded-full px-4 transition-colors ${
                    item.active ? 'font-semibold text-[#006B5E]' : 'text-[#334155] hover:text-[#006B5E]'
                  }`}
                >
                  {item.active ? (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={highlightTransition}
                      className="absolute inset-0 -z-10 rounded-full bg-[#CCFBF1]/80 ring-1 ring-[#006B5E]/20"
                    />
                  ) : null}
                  {Icon ? <Icon className="h-4 w-4" /> : null}
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <DropdownMenu onOpenChange={(open) => open && fetchNotifications(true)}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#334155] transition-colors hover:border-[#006B5E]/50 hover:bg-[#EDF5F3] hover:text-[#006B5E]"
                  aria-label="การแจ้งเตือน"
                >
                  <Bell size={20} animateOnHover />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C2410C] px-1 font-mono text-[11px] font-bold text-white shadow">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 rounded-2xl border-[#CBD5E1] bg-white p-0 text-[#0F172A] shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#0F172A]">การแจ้งเตือน</p>
                    <p className="text-[11px] text-[#64748B]">ยังไม่อ่าน {unreadCount} รายการ</p>
                  </div>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#006B5E] transition-colors hover:bg-[#EDF5F3]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      อ่านทั้งหมด
                    </button>
                  ) : null}
                </div>
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto p-1">
                  {notifLoading && notifications.length === 0 ? (
                    <div className="space-y-2 p-3">
                      <div className="h-10 animate-pulse rounded-lg bg-[#E2EFEC]/80" />
                      <div className="h-10 animate-pulse rounded-lg bg-[#E2EFEC]/80" />
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-[#64748B]">ยังไม่มีการแจ้งเตือนในขณะนี้</p>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        onSelect={() => markRead(n)}
                        className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl px-3 py-2.5 text-left ${
                          n.is_read ? 'text-[#334155]' : 'bg-[#EDF5F3]/80 text-[#0F172A]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A]">{n.title}</span>
                          {!n.is_read ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#C2410C]" /> : null}
                        </div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-[#334155]">{n.message}</p>
                        <span className="font-mono text-[10px] text-[#64748B]">{n.created_at}</span>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <div className="hidden items-center gap-2 md:flex">
            {user && roleInfo ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-3.5 text-sm font-medium text-[#0F172A] transition-colors hover:border-[#006B5E]/50 hover:bg-[#EDF5F3]"
                  >
                    <UserCircle2 className="h-5 w-5 text-[#006B5E]" />
                    <span className="max-w-[140px] truncate">{user.full_name}</span>
                    <ChevronDown className="h-4 w-4 text-[#64748B]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-2xl border-[#CBD5E1] bg-white p-1.5 text-[#0F172A] shadow-xl">
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <p className="truncate text-sm font-bold text-[#0F172A]">{user.full_name}</p>
                    <p className="mt-0.5 text-xs font-normal text-[#64748B]">
                      บทบาท: <span className="font-semibold text-[#006B5E]">{roleInfo.label}</span>
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl px-2.5 py-2">
                    <Link href={roleInfo.home} className="flex items-center gap-2">
                      <LayoutDashboard className="h-4 w-4 text-[#006B5E]" />
                      ไปที่แดชบอร์ดของฉัน
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl px-2.5 py-2">
                    <Link href="/postings" className="flex items-center gap-2">
                      <Search className="h-4 w-4 text-[#334155]" />
                      ค้นหาประกาศฝึกงาน
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={handleLogout}
                    className="cursor-pointer rounded-xl px-2.5 py-2 text-[#DC2626] focus:bg-[#FEE2E2] focus:text-[#991B1B]"
                  >
                    <LogOut className="h-4 w-4" />
                    ออกจากระบบ
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <ActionLink href="/login" variant="primary" size="md">
                เข้าสู่ระบบ
              </ActionLink>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#CBD5E1] text-[#334155] transition-colors hover:bg-[#EDF5F3] md:hidden"
            aria-label="เปิดเมนู"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-[#CBD5E1]/80 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`flex h-11 items-center rounded-xl px-3.5 transition-colors ${
                  item.active
                    ? 'bg-[#CCFBF1]/80 font-semibold text-[#003D35]'
                    : 'font-medium text-[#334155] hover:bg-[#EDF5F3]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            {user && roleInfo ? (
              <>
                <div className="border-t border-slate-100 px-3 pt-2 text-xs text-[#64748B]">
                  เข้าสู่ระบบในชื่อ: {user.full_name}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DC2626]/25 bg-[#FEE2E2] font-medium text-[#991B1B]"
                >
                  <LogOut className="h-4 w-4" />
                  ออกจากระบบ
                </button>
              </>
            ) : (
              <ActionLink
                href="/login"
                variant="primary"
                size="md"
                onClick={() => setMenuOpen(false)}
                className="w-full"
              >
                เข้าสู่ระบบ
              </ActionLink>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
