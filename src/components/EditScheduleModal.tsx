import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ServiceScheduleItem } from '../types/media';

interface EditScheduleModalProps {
  services: ServiceScheduleItem[];
  storedIds: string[];
  onClose: () => void;
}

export function EditScheduleModal({ services, storedIds, onClose }: EditScheduleModalProps) {
  const [rows, setRows] = useState<ServiceScheduleItem[]>(() =>
    services.map((s) => ({ ...s }))
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleRowChange = (index: number, field: 'day' | 'time' | 'focus', value: string) => {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    if (rows.length >= 10) return;
    setRows((prev) => [
      ...prev,
      {
        id: `service-${Date.now()}`,
        day: '',
        time: '',
        focus: '',
        sortOrder: prev.length,
        active: true,
      },
    ]);
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleaned = rows.map((row, idx) => ({
      id: row.id.replace(/[^a-zA-Z0-9_-]/g, '') || `service-${idx}`,
      day: row.day.trim().slice(0, 80),
      time: row.time.trim().slice(0, 80),
      focus: row.focus.trim().slice(0, 160),
      sortOrder: idx,
      active: true,
    }));

    if (cleaned.length === 0) {
      setErrorMsg('Please keep at least one weekly service row.');
      return;
    }

    for (const item of cleaned) {
      if (item.day.length < 2 || item.time.length < 2 || item.focus.length < 2) {
        setErrorMsg('Each service needs a name, time, and description (at least 2 characters).');
        return;
      }
    }

    setSaving(true);
    const batch = writeBatch(db);
    const keptIds = new Set(cleaned.map((c) => c.id));

    for (const oldId of storedIds) {
      if (!keptIds.has(oldId)) {
        batch.delete(doc(db, 'services', oldId));
      }
    }

    for (const item of cleaned) {
      batch.set(doc(db, 'services', item.id), {
        day: item.day,
        time: item.time,
        focus: item.focus,
        sortOrder: item.sortOrder,
        active: true,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'services');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Weekly Service Times"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-white border border-blue-100 rounded-2xl overflow-hidden my-6 shadow-xl">
        <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-blue-700">
              Weekly Gatherings
            </p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Edit Service Times
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule editor"
            className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-blue-100/70 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div
                key={row.id}
                className="p-4 bg-slate-50/90 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-4 space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Service Name
                  </label>
                  <input
                    type="text"
                    required
                    value={row.day}
                    onChange={(e) => handleRowChange(idx, 'day', e.target.value)}
                    maxLength={80}
                    placeholder="Sunday First Service"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                  />
                </div>

                <div className="sm:col-span-3 space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600">Time</label>
                  <input
                    type="text"
                    required
                    value={row.time}
                    onChange={(e) => handleRowChange(idx, 'time', e.target.value)}
                    maxLength={80}
                    placeholder="09:00AM-10:15am"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                  />
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Focus / Ministry
                  </label>
                  <input
                    type="text"
                    required
                    value={row.focus}
                    onChange={(e) => handleRowChange(idx, 'focus', e.target.value)}
                    maxLength={160}
                    placeholder="Morning Intercession, Praise & Word"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(idx)}
                    disabled={rows.length <= 1}
                    title="Remove row"
                    aria-label={`Remove ${row.day || 'service'}`}
                    className="w-10 h-10 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {rows.length < 10 && (
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Service Time</span>
            </button>
          )}

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Service Times'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
