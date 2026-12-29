import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { UserPlus, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FELLOWSHIP_MEMBER_ROLES,
  MEMBER_FIELD_LIMITS,
} from '../types/media';
import type {
  FellowshipMemberRecord,
  FellowshipMemberRole,
  MinistryItem,
} from '../types/media';

interface FellowshipMemberModalProps {
  ministries: MinistryItem[];
  storedMinistryIds: string[];
  initialMinistryId?: string;
  editingMember?: FellowshipMemberRecord | null;
  user: User;
  onClose: () => void;
  onSaved?: (ministryId: string, fullName: string, isEdit: boolean) => void;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function FellowshipMemberModal({
  ministries,
  storedMinistryIds,
  initialMinistryId,
  editingMember = null,
  user,
  onClose,
  onSaved,
}: FellowshipMemberModalProps) {
  const defaultId =
    editingMember?.ministryId || initialMinistryId || ministries[0]?.id || '';

  const [ministryId, setMinistryId] = useState(defaultId);
  const [fullName, setFullName] = useState(editingMember?.fullName || '');
  const [role, setRole] = useState<FellowshipMemberRole>(editingMember?.role || 'Member');
  const [phone, setPhone] = useState(editingMember?.phone || '');
  const [email, setEmail] = useState(editingMember?.email || '');
  const [joinedDate, setJoinedDate] = useState(editingMember?.joinedDate || todayIso());
  const [notes, setNotes] = useState(editingMember?.notes || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim().slice(0, MEMBER_FIELD_LIMITS.FULL_NAME_MAX);
    const cleanPhone = phone.trim().slice(0, MEMBER_FIELD_LIMITS.PHONE_MAX);
    const cleanEmail = email.trim().slice(0, MEMBER_FIELD_LIMITS.EMAIL_MAX);
    const cleanNotes = notes.trim().slice(0, MEMBER_FIELD_LIMITS.NOTES_MAX);
    const cleanJoinedDate = joinedDate.trim().slice(0, MEMBER_FIELD_LIMITS.JOINED_DATE_MAX);

    if (cleanName.length < MEMBER_FIELD_LIMITS.FULL_NAME_MIN) {
      setErrorMsg('Please enter the member’s full name (at least 2 characters).');
      return;
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address or leave the field blank.');
      return;
    }

    const safeMinistryId = ministryId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    const targetMinistry = ministries.find((m) => m.id === ministryId);
    if (!safeMinistryId || !targetMinistry) {
      setErrorMsg('Please choose a fellowship group.');
      return;
    }

    setSaving(true);
    try {
      if (editingMember) {
        const path = `ministries/${editingMember.ministryId}/members/${editingMember.id}`;
        await updateDoc(doc(db, 'ministries', editingMember.ministryId, 'members', editingMember.id), {
          fullName: cleanName,
          role,
          phone: cleanPhone,
          email: cleanEmail,
          notes: cleanNotes,
          joinedDate: cleanJoinedDate,
          updatedAt: serverTimestamp(),
        });
        onSaved?.(editingMember.ministryId, cleanName, true);
        void path;
      } else {
        const batch = writeBatch(db);
        const ministryRef = doc(db, 'ministries', safeMinistryId);

        // Ensure parent ministry document exists atomically for default fellowships
        if (!storedMinistryIds.includes(targetMinistry.id)) {
          batch.set(ministryRef, {
            name: (targetMinistry.name || 'Fellowship').trim().slice(0, 80),
            summary: (targetMinistry.summary || 'Fellowship at FGCK Shiloh Nakuru.')
              .trim()
              .slice(0, 400),
            leaderName: (targetMinistry.leaderName || '').trim().slice(0, 80),
            meetingTime: (targetMinistry.meetingTime || '').trim().slice(0, 80),
            location: (targetMinistry.location || '').trim().slice(0, 100),
            photoUrl: (targetMinistry.photoUrl || '').trim().slice(0, 500),
            sortOrder: typeof targetMinistry.sortOrder === 'number' ? targetMinistry.sortOrder : 0,
            active: true,
            updatedAt: serverTimestamp(),
          });
        }

        const newMemberRef = doc(collection(db, 'ministries', safeMinistryId, 'members'));
        batch.set(newMemberRef, {
          fullName: cleanName,
          role,
          phone: cleanPhone,
          email: cleanEmail,
          notes: cleanNotes,
          joinedDate: cleanJoinedDate,
          ministryId: safeMinistryId,
          addedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        onSaved?.(safeMinistryId, cleanName, false);
      }

      onClose();
    } catch (err) {
      const path = editingMember
        ? `ministries/${editingMember.ministryId}/members/${editingMember.id}`
        : `ministries/${safeMinistryId}/members`;
      try {
        handleFirestoreError(err, editingMember ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch {
        setErrorMsg('Unable to save member details right now. Please try again.');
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
      aria-label={editingMember ? 'Edit Fellowship Member' : 'Add Fellowship Member'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-blue-100 rounded-2xl overflow-hidden my-8 shadow-xl">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0B1F44] via-[#1D4ED8] to-[#0EA5E9] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <UserPlus className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-widest text-sky-200">
                Admin Only · Private Roster
              </p>
              <h2 className="font-display text-xl font-semibold truncate">
                {editingMember ? 'Edit Member Details' : 'Add Fellowship Member'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="member-fellowship" className="block text-xs font-semibold text-slate-700">
              Fellowship Group
            </label>
            <select
              id="member-fellowship"
              value={ministryId}
              disabled={Boolean(editingMember)}
              onChange={(e) => setMinistryId(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            >
              {ministries.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="member-name" className="block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                id="member-name"
                type="text"
                required
                minLength={MEMBER_FIELD_LIMITS.FULL_NAME_MIN}
                maxLength={MEMBER_FIELD_LIMITS.FULL_NAME_MAX}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Grace Wanjiku"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-role" className="block text-xs font-semibold text-slate-700">
                Role
              </label>
              <select
                id="member-role"
                value={role}
                onChange={(e) => setRole(e.target.value as FellowshipMemberRole)}
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              >
                {FELLOWSHIP_MEMBER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="member-phone" className="block text-xs font-semibold text-slate-700">
                Phone Number (Optional)
              </label>
              <input
                id="member-phone"
                type="tel"
                maxLength={MEMBER_FIELD_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 0712 345 678"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-email" className="block text-xs font-semibold text-slate-700">
                Email (Optional)
              </label>
              <input
                id="member-email"
                type="email"
                maxLength={MEMBER_FIELD_LIMITS.EMAIL_MAX}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="member-joined" className="block text-xs font-semibold text-slate-700">
              Date Joined (Optional)
            </label>
            <input
              id="member-joined"
              type="date"
              maxLength={MEMBER_FIELD_LIMITS.JOINED_DATE_MAX}
              value={joinedDate}
              onChange={(e) => setJoinedDate(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="member-notes" className="block text-xs font-semibold text-slate-700">
              Private Notes (Optional)
            </label>
            <textarea
              id="member-notes"
              rows={2}
              maxLength={MEMBER_FIELD_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Choir alto, serves on hospitality team"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            Member contact details are private and visible only to the verified church admin.
          </p>

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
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
              className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
