import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Plus, Trash2, X } from 'lucide-react';
import { PhotoUploadField } from './PhotoUploadField';
import { getFellowshipProfile } from '../data/fellowshipProfiles';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isValidImageUrl } from '../lib/photoUpload';
import type { MinistryItem } from '../types/media';

interface EditMinistriesModalProps {
  ministries: MinistryItem[];
  storedIds: string[];
  user: User;
  onClose: () => void;
}

export function EditMinistriesModal({
  ministries,
  storedIds,
  user,
  onClose,
}: EditMinistriesModalProps) {
  const [rows, setRows] = useState<MinistryItem[]>(() =>
    ministries.map((m, idx) => ({ ...m, photoUrl: m.photoUrl || '', sortOrder: idx }))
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

  const updateRow = (index: number, patch: Partial<MinistryItem>) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    if (rows.length >= 12) return;
    setRows((prev) => [
      ...prev,
      {
        id: `ministry-${Date.now()}`,
        name: '',
        summary: '',
        leaderName: '',
        meetingTime: '',
        location: 'Main Sanctuary',
        photoUrl: '',
        sortOrder: prev.length,
        active: true,
      },
    ]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleaned = rows.map((row, idx) => ({
      id: row.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || `ministry-${idx}`,
      name: row.name.trim().slice(0, 80),
      summary: row.summary.trim().slice(0, 400),
      leaderName: row.leaderName.trim().slice(0, 80),
      meetingTime: row.meetingTime.trim().slice(0, 80),
      location: row.location.trim().slice(0, 100),
      photoUrl: (row.photoUrl || '').trim().slice(0, 500),
      sortOrder: idx,
      active: true,
    }));

    if (cleaned.length === 0) {
      setErrorMsg('Please keep at least one ministry listed.');
      return;
    }

    if (cleaned.some((m) => m.name.length < 2 || m.summary.length < 5)) {
      setErrorMsg('Each ministry needs a name and a short description.');
      return;
    }

    if (cleaned.some((m) => !isValidImageUrl(m.photoUrl))) {
      setErrorMsg('One or more fellowship photos use an invalid URL. Please upload a file or use an http/https URL.');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const nextIds = new Set(cleaned.map((m) => m.id));

      for (const oldId of storedIds) {
        if (!nextIds.has(oldId)) {
          batch.delete(doc(db, 'ministries', oldId));
        }
      }

      for (const item of cleaned) {
        const { id, ...fields } = item;
        batch.set(doc(db, 'ministries', id), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'ministries');
      } catch {
        setErrorMsg('Unable to save ministries right now. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Ministries"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-blue-100 rounded-2xl overflow-hidden my-8 shadow-xl">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0B1F44] via-[#1D4ED8] to-[#4338CA] text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-sky-200">
              Admin Settings
            </p>
            <h2 className="font-display text-xl font-semibold">Edit Ministries &amp; Photos</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {rows.map((row, idx) => {
            const defaultPhoto = getFellowshipProfile({ ...row, photoUrl: '' }).imageUrl;
            return (
              <div
                key={row.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-blue-800">
                    Ministry {idx + 1}
                  </p>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <PhotoUploadField
                  label="Fellowship Photo"
                  value={row.photoUrl || ''}
                  defaultPreviewUrl={defaultPhoto}
                  user={user}
                  onChange={(nextUrl) => updateRow(idx, { photoUrl: nextUrl })}
                  previewShape="landscape"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={row.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                    placeholder="Ministry name"
                    className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={row.leaderName}
                    onChange={(e) => updateRow(idx, { leaderName: e.target.value })}
                    placeholder="Leader or team name"
                    className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>

                <textarea
                  required
                  maxLength={400}
                  rows={2}
                  value={row.summary}
                  onChange={(e) => updateRow(idx, { summary: e.target.value })}
                  placeholder="Brief description of how this group serves"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={80}
                    value={row.meetingTime}
                    onChange={(e) => updateRow(idx, { meetingTime: e.target.value })}
                    placeholder="Meeting time (e.g. Fridays · 5:30 PM)"
                    className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={row.location}
                    onChange={(e) => updateRow(idx, { location: e.target.value })}
                    placeholder="Location (e.g. Youth Hall)"
                    className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>
              </div>
            );
          })}

          {rows.length < 12 && (
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Ministry</span>
            </button>
          )}

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Ministries'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
