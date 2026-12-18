'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ReducedMotionConfig,
  blur,
  scale,
  spring,
  transition as motionTransition,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { ActionButton } from '@/components/ui/action-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

let toastCounter = 0;
let addToastHandler = null;
let openSwalHandler = null;

function pushToast(type, message, title, duration) {
  if (!addToastHandler) return;
  toastCounter += 1;
  addToastHandler({
    id: `toast-${toastCounter}`,
    type,
    title: title || null,
    message: String(message || ''),
    duration: duration ?? (type === 'error' ? 4800 : 3500),
  });
}

export const snackbar = {
  success: (message, title, duration) => pushToast('success', message, title, duration),
  error: (message, title, duration) => pushToast('error', message, title, duration),
  warning: (message, title, duration) => pushToast('warning', message, title, duration),
  info: (message, title, duration) => pushToast('info', message, title, duration),
};

export const swal = {
  fire(options = {}) {
    if (!openSwalHandler) return Promise.resolve(true);
    return new Promise((resolve) => {
      openSwalHandler({
        mode: 'alert',
        icon: options.icon || 'success',
        title: options.title || 'แจ้งเตือน',
        text: options.text || '',
        confirmText: options.confirmText || 'ตกลง',
        confirmVariant: options.confirmVariant || 'primary',
        resolve,
      });
    });
  },
  confirm(options = {}) {
    if (!openSwalHandler) return Promise.resolve(false);
    return new Promise((resolve) => {
      openSwalHandler({
        mode: 'confirm',
        icon: options.icon || 'warning',
        title: options.title || 'ยืนยันการดำเนินการ',
        text: options.text || '',
        confirmText: options.confirmText || 'ยืนยัน',
        cancelText: options.cancelText || 'ยกเลิก',
        confirmVariant: options.confirmVariant || 'primary',
        resolve,
      });
    });
  },
};

const TOAST_META = {
  success: {
    Icon: CheckCircle2,
    border: 'border-[#15803D]/35',
    iconBg: 'bg-emerald-100 text-[#15803D]',
    bar: 'bg-[#15803D]',
    defaultTitle: 'สำเร็จ',
  },
  error: {
    Icon: XCircle,
    border: 'border-[#DC2626]/35',
    iconBg: 'bg-[#FEE2E2] text-[#DC2626]',
    bar: 'bg-[#DC2626]',
    defaultTitle: 'เกิดข้อผิดพลาด',
  },
  warning: {
    Icon: AlertTriangle,
    border: 'border-[#C2410C]/35',
    iconBg: 'bg-[#FFEDD5] text-[#C2410C]',
    bar: 'bg-[#C2410C]',
    defaultTitle: 'คำเตือน',
  },
  info: {
    Icon: Info,
    border: 'border-[#006B5E]/35',
    iconBg: 'bg-[#CCFBF1] text-[#006B5E]',
    bar: 'bg-[#006B5E]',
    defaultTitle: 'แจ้งให้ทราบ',
  },
};

const SWAL_ICON_META = {
  success: {
    Icon: CheckCircle2,
    ring: 'bg-emerald-100 text-[#15803D] ring-emerald-200',
  },
  error: {
    Icon: XCircle,
    ring: 'bg-[#FEE2E2] text-[#DC2626] ring-red-200',
  },
  warning: {
    Icon: AlertTriangle,
    ring: 'bg-[#FFEDD5] text-[#C2410C] ring-orange-200',
  },
  question: {
    Icon: HelpCircle,
    ring: 'bg-[#CCFBF1] text-[#006B5E] ring-teal-200',
  },
  info: {
    Icon: Info,
    ring: 'bg-[#CCFBF1] text-[#006B5E] ring-teal-200',
  },
};

export function FeedbackProvider() {
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null);

  const enter = useTempoTransition(spring.toast);
  const leave = useTempoTransition(motionTransition.dismiss);
  const iconPop = useTempoTransition(spring.bounce);

  useEffect(() => {
    addToastHandler = (toast) => {
      setToasts((prev) => [...prev.slice(-4), toast]);
      if (toast.duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== toast.id));
        }, toast.duration);
      }
    };
    openSwalHandler = (cfg) => {
      setModal(cfg);
    };
    return () => {
      addToastHandler = null;
      openSwalHandler = null;
    };
  }, []);

  function dismissToast(id) {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }

  function closeModal(result) {
    if (modal?.resolve) {
      modal.resolve(result);
    }
    setModal(null);
  }

  const swalMeta = SWAL_ICON_META[modal?.icon] || SWAL_ICON_META.info;
  const SwalIcon = swalMeta.Icon;

  return (
    <ReducedMotionConfig>
      {/* Snackbar / Toast Stack */}
      <ol className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const meta = TOAST_META[toast.type] || TOAST_META.info;
            const ToastIcon = meta.Icon;
            return (
              <motion.li
                key={toast.id}
                role="status"
                layout="position"
                initial={{
                  opacity: 0,
                  y: '100%',
                  scale: scale.toast,
                  filter: blur.surface,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: 'blur(0px)',
                  transition: enter,
                }}
                exit={{
                  opacity: 0,
                  scale: scale.toast,
                  filter: blur.surface,
                  transition: leave,
                }}
                transition={enter}
                style={{ originY: 1 }}
                className={`pointer-events-auto relative overflow-hidden rounded-2xl border bg-white/95 p-3.5 shadow-2xl backdrop-blur-md ${meta.border}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
                  >
                    <ToastIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 pr-5">
                    <p className="font-display text-sm font-semibold text-[#0F172A]">
                      {toast.title || meta.defaultTitle}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#334155]">{toast.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(toast.id)}
                    aria-label="ปิดการแจ้งเตือน"
                    className="absolute right-2.5 top-2.5 rounded-full p-1 text-[#64748B] transition-colors hover:bg-[#F4F8F7] hover:text-[#0F172A]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <span className={`absolute inset-x-0 bottom-0 h-1 opacity-80 ${meta.bar}`} />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      {/* SweetAlert-style Animated Dialog */}
      <Dialog
        open={Boolean(modal)}
        onOpenChange={(open) => {
          if (!open && modal) {
            closeModal(false);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-3xl border-[#CBD5E1] bg-white p-6 text-center shadow-2xl sm:p-7">
          {modal ? (
            <div className="flex flex-col items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={iconPop}
                className={`flex h-16 w-16 items-center justify-center rounded-full ring-8 ${swalMeta.ring}`}
              >
                <SwalIcon className="h-8 w-8" />
              </motion.div>

              <DialogTitle className="font-display mt-4 text-xl font-bold text-[#0F172A]">
                {modal.title}
              </DialogTitle>
              {modal.text ? (
                <DialogDescription className="mt-2 text-sm leading-relaxed text-[#334155]">
                  {modal.text}
                </DialogDescription>
              ) : (
                <DialogDescription className="sr-only">{modal.title}</DialogDescription>
              )}

              <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2.5">
                {modal.mode === 'confirm' ? (
                  <ActionButton
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => closeModal(false)}
                    className="min-w-[110px]"
                  >
                    {modal.cancelText || 'ยกเลิก'}
                  </ActionButton>
                ) : null}
                <ActionButton
                  type="button"
                  variant={modal.confirmVariant || 'primary'}
                  size="md"
                  onClick={() => closeModal(true)}
                  className="min-w-[120px]"
                >
                  {modal.confirmText || 'ตกลง'}
                </ActionButton>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </ReducedMotionConfig>
  );
}
