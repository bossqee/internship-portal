'use client';

import { apiFetch } from './api';

export function isPushSupported() {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getPushStatus() {
  if (!isPushSupported()) {
    return { supported: false, permission: 'unsupported', subscribed: false };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (reg) {
      reg.update().catch(() => {});
    }
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return {
      supported: true,
      permission: Notification.permission,
      subscribed: Boolean(sub),
    };
  } catch (_err) {
    return {
      supported: true,
      permission: Notification.permission,
      subscribed: false,
    };
  }
}

export async function subscribeToPush() {
  if (!isPushSupported()) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบ Web Push');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('กรุณาอนุญาตการแจ้งเตือนในเบราว์เซอร์ก่อน');
  }

  const keyInfo = await apiFetch('/api/notifications/vapid-public-key', { noCache: true });
  if (!keyInfo?.enabled || !keyInfo?.publicKey) {
    throw new Error('เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า Web Push (VAPID Key)');
  }

  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey),
    });
  }

  await apiFetch('/api/notifications/subscribe', {
    method: 'POST',
    body: { subscription: sub.toJSON() },
  });

  return { subscribed: true, endpoint: sub.endpoint };
}

export async function unsubscribeFromPush() {
  if (!isPushSupported()) return { unsubscribed: true };
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    try {
      await apiFetch('/api/notifications/unsubscribe', {
        method: 'POST',
        body: { endpoint: sub.endpoint },
      });
    } catch (_err) {}
    await sub.unsubscribe();
  }
  return { unsubscribed: true };
}
