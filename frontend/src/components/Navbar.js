'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { spring, useTempoTransition } from '@animate-ui/react/utils/motion';
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Sparkles,
  UserCircle2,
  X,
  XCircle,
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
import { getPushStatus, subscribeToPush, unsubscribeFromPush } from '@/lib/push';
import { ROLE_META } from '@/lib/constants';

function formatRelativeThai(dateStr) {
  if (!dateStr) return '';
  const normalized = String(dateStr).includes('T')
    ? String(dateStr)
    : String(dateStr).replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(dateStr);

  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'เมื่อสักครู่';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} ชม. ที่แล้ว`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'เมื่อวาน';
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function getNotifStyle(rawTitle) {
  const title = String(rawTitle || '');
  if (/ไม่อนุมัติ|ไม่ผ่าน|ไม่ได้ตอบรับ/.test(title)) {
    return {
      Icon: XCircle,
      iconBg: 'bg-red-100 text-red-600',
      bar: 'bg-red-500',
      snackType: 'error',
    };
  }
  if (/แก้ไข|ส่งกลับ|ปรับปรุง/.test(title)) {
    return {
      Icon: AlertTriangle,
      iconBg: 'bg-amber-100 text-amber-600',
      bar: 'bg-amber-500',
      snackType: 'warning',
    };
  }
  if (/อนุมัติ|ตอบรับ|ผ่าน|ยืนยันแล้ว|เรียบร้อย/.test(title)) {
    return {
      Icon: CheckCircle2,
      iconBg: 'bg-emerald-100 text-emerald-600',
      bar: 'bg-emerald-500',
      snackType: 'success',
    };
  }
  return {
    Icon: FileText,
    iconBg: 'bg-[#CCFBF1] text-[#006B5E]',
    bar: 'bg-[#006B5E]',
    snackType: 'info',
  };
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifTab, setNotifTab] = useState('all');
  const [pushState, setPushState] = useState({ supported: false, permission: 'default', subscribed: false });
  const [pushBusy, setPushBusy] = useState(false);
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
    if (user) {
      getPushStatus().then(setPushState).catch(() => {});
    }
  }, [fetchNotifications, user]);

  useEffect(() => {
    if (!user || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    function handleSwMessage(event) {
      if (event.data?.type !== 'PUSH_RECEIVED') return;
      const payload = event.data.payload || {};
      const style = getNotifStyle(payload.title);
      const cleanTitle = String(payload.title || 'แจ้งเตือนระบบฝึกงาน').replace(/^[✅⚠️❌🔔📋]\s*/, '');
      snackbar[style.snackType](payload.body || '', cleanTitle, 6000);
      fetchNotifications(true);
    }
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, [user, fetchNotifications]);

  async function refreshPushStatus() {
    const next = await getPushStatus();
    setPushState(next);
  }

  async function handleEnablePush() {
    setPushBusy(true);
    try {
      await subscribeToPush();
      await refreshPushStatus();
      snackbar.success('เปิดแจ้งเตือนบนหน้าจอเรียบร้อยแล้ว');
    } catch (err) {
      await refreshPushStatus();
      snackbar.error(err.message || 'ไม่สามารถเปิดแจ้งเตือนได้');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    setPushBusy(true);
    try {
      await unsubscribeFromPush();
      await refreshPushStatus();
      snackbar.info('ปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว');
    } catch (err) {
      snackbar.error(err.message || 'ไม่สามารถปิดแจ้งเตือนได้');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setPushBusy(true);
    try {
      const res = await apiFetch('/api/notifications/test', { method: 'POST' });
      if (res?.sent > 0) {
        snackbar.success('ส่งแจ้งเตือนทดสอบแล้ว กรุณาดูที่หน้าจอ');
      } else {
        snackbar.warning('ไม่พบการเชื่อมต่อแจ้งเตือนบนอุปกรณ์นี้');
      }
    } catch (err) {
      snackbar.error(err.message || 'ส่งแจ้งเตือนทดสอบไม่สำเร็จ');
    } finally {
      setPushBusy(false);
    }
  }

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
            <DropdownMenu
              onOpenChange={(open) => {
                if (open) {
                  fetchNotifications(true);
                  refreshPushStatus();
                }
              }}
            >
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
              <DropdownMenuContent
                align="end"
                className="w-[340px] overflow-hidden rounded-2xl border-[#CBD5E1]/90 bg-white p-0 text-[#0F172A] shadow-2xl sm:w-[390px]"
              >
                {/* Gradient Header */}
                <div className="bg-gradient-to-r from-[#006B5E] to-[#0F766E] px-4 py-3 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold">การแจ้งเตือน</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        {unreadCount} ใหม่
                      </span>
                    </div>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/25"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        อ่านทั้งหมด
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1.5 border-b border-slate-200/70 bg-[#F4F8F7] px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setNotifTab('all')}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      notifTab === 'all'
                        ? 'bg-[#006B5E] text-white shadow-sm'
                        : 'text-[#475569] hover:bg-white hover:text-[#006B5E]'
                    }`}
                  >
                    ทั้งหมด ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('unread')}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      notifTab === 'unread'
                        ? 'bg-[#006B5E] text-white shadow-sm'
                        : 'text-[#475569] hover:bg-white hover:text-[#006B5E]'
                    }`}
                  >
                    ยังไม่อ่าน ({unreadCount})
                  </button>
                </div>

                {/* Notification Items */}
                <div className="max-h-80 space-y-1 overflow-y-auto p-2">
                  {notifLoading && notifications.length === 0 ? (
                    <div className="space-y-2 p-2">
                      <div className="h-14 animate-pulse rounded-xl bg-[#E2EFEC]/80" />
                      <div className="h-14 animate-pulse rounded-xl bg-[#E2EFEC]/80" />
                    </div>
                  ) : (() => {
                    const visibleNotifs =
                      notifTab === 'unread'
                        ? notifications.filter((n) => !n.is_read)
                        : notifications;
                    if (visibleNotifs.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EDF5F3] text-[#006B5E]">
                            {notifTab === 'unread' ? (
                              <CheckCheck className="h-5 w-5" />
                            ) : (
                              <BellRing className="h-5 w-5" />
                            )}
                          </span>
                          <p className="mt-2.5 text-xs font-semibold text-[#0F172A]">
                            {notifTab === 'unread'
                              ? 'อ่านครบทั้งหมดแล้ว'
                              : 'ยังไม่มีการแจ้งเตือนในขณะนี้'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            เมื่อมีการอัปเดตสถานะคำขอ ระบบจะแจ้งเตือนที่นี่ทันที
                          </p>
                        </div>
                      );
                    }
                    return visibleNotifs.slice(0, 15).map((n) => {
                      const style = getNotifStyle(n.title);
                      const NotifIcon = style.Icon;
                      return (
                        <DropdownMenuItem
                          key={n.id}
                          onSelect={() => markRead(n)}
                          className={`relative flex cursor-pointer items-start gap-3 overflow-hidden rounded-xl p-2.5 text-left transition-colors ${
                            n.is_read
                              ? 'bg-white text-[#334155] hover:bg-slate-50'
                              : 'bg-[#EDF5F3]/75 text-[#0F172A] hover:bg-[#EDF5F3]'
                          }`}
                        >
                          {!n.is_read ? (
                            <span
                              className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${style.bar}`}
                            />
                          ) : null}
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
                          >
                            <NotifIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="line-clamp-1 text-xs font-bold text-[#0F172A]">
                                {n.title}
                              </span>
                              <span className="shrink-0 text-[10px] font-medium text-[#64748B]">
                                {formatRelativeThai(n.created_at)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                              {n.message}
                            </p>
                          </div>
                        </DropdownMenuItem>
                      );
                    });
                  })()}
                </div>

                {/* Web Push Toggle Card */}
                <div className="border-t border-slate-200/80 bg-[#F4F8F7]/90 p-3">
                  {!pushState.supported ? (
                    <p className="text-center text-[11px] text-[#64748B]">
                      เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนบนหน้าจอ
                    </p>
                  ) : pushState.permission === 'denied' ? (
                    <p className="text-center text-[11px] font-medium text-[#B45309]">
                      ถูกบล็อกแจ้งเตือน — กรุณาเปิดสิทธิ์ในการตั้งค่าไซต์ของเบราว์เซอร์
                    </p>
                  ) : pushState.subscribed ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#006B5E]/20 bg-white px-3 py-2 shadow-sm">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#006B5E]">
                          <Sparkles className="h-3.5 w-3.5" />
                        </span>
                        <div className="leading-tight">
                          <p className="text-[11px] font-bold text-[#006B5E]">
                            แจ้งเตือนบนหน้าจอ: เปิดอยู่
                          </p>
                          <p className="text-[10px] text-[#64748B]">รับแจ้งเตือนทันทีแม้อยู่หน้าอื่น</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={handleTestPush}
                          className="rounded-lg bg-[#006B5E] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#008575] disabled:opacity-50"
                        >
                          ทดสอบ
                        </button>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={handleDisablePush}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#64748B] transition-colors hover:bg-slate-100 disabled:opacity-50"
                        >
                          ปิด
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={handleEnablePush}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#006B5E] to-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                    >
                      <BellRing className="h-4 w-4" />
                      <span>
                        {pushBusy ? 'กำลังเปิดใช้งาน...' : 'เปิดแจ้งเตือนบนหน้าจอ (คอม/มือถือ)'}
                      </span>
                    </button>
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
