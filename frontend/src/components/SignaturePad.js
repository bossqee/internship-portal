'use client';

import { useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { ActionButton } from '@/components/ui/action-button';

export default function SignaturePad({ initialUrl = null, onSaved, label = 'ลายเซ็นออนไลน์' }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [savedUrl, setSavedUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function getPoint(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setDrawing(true);
    setHasStroke(true);
    setError('');
  }

  function handlePointerMove(e) {
    if (!drawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function handlePointerUp() {
    setDrawing(false);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    setError('');
  }

  async function saveCanvasSignature() {
    if (!hasStroke) {
      setError('กรุณาวาดลายเซ็นในกรอบก่อนบันทึก');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const res = await apiFetch('/api/uploads/signature', {
        method: 'POST',
        body: { dataUrl },
      });
      setSavedUrl(res.url);
      if (onSaved) onSaved(res.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch('/api/uploads/signature', {
        method: 'POST',
        body: formData,
      });
      setSavedUrl(res.url);
      if (onSaved) onSaved(res.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-sm font-semibold text-[#0F172A]">{label}</p>
        {savedUrl ? (
          <span className="rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-xs font-semibold text-[#003D35]">
            บันทึกลายเซ็นพร้อมใช้งานแล้ว
          </span>
        ) : null}
      </div>

      {savedUrl ? (
        <div className="mb-3 rounded-xl border border-[#CBD5E1]/70 bg-[#EDF5F3] p-2.5">
          <p className="mb-1 text-xs text-[#334155]">ลายเซ็นที่บันทึกไว้ล่าสุด:</p>
          <img src={savedUrl} alt="ลายเซ็นที่บันทึก" className="h-14 w-auto object-contain" />
        </div>
      ) : null}

      <canvas
        ref={canvasRef}
        width={480}
        height={160}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full touch-none rounded-xl border border-dashed border-[#006B5E]/40 bg-[#F4F8F7]"
      />
      <p className="mt-1.5 text-xs text-[#64748B]">ใช้นิ้วหรือเมาส์วาดลายเซ็นในกรอบด้านบน หรืออัปโหลดภาพลายเซ็น PNG/JPEG</p>

      {error ? <p className="mt-2 text-xs font-medium text-[#DC2626]">{error}</p> : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ActionButton type="button" variant="outline" size="md" onClick={clearCanvas} disabled={busy}>
          ล้างลายเซ็น
        </ActionButton>
        <ActionButton type="button" variant="primary" size="md" onClick={saveCanvasSignature} loading={busy}>
          {busy ? 'กำลังบันทึก...' : 'บันทึกลายเซ็น'}
        </ActionButton>
        <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] transition-colors hover:border-[#006B5E] hover:bg-[#EDF5F3] hover:text-[#006B5E]">
          อัปโหลดรูปภาพ
          <input type="file" accept="image/png,image/jpeg" onChange={handleFileUpload} className="sr-only" />
        </label>
      </div>
    </div>
  );
}
