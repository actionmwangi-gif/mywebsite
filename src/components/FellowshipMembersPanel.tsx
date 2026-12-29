import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Lock,
  Mail,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FellowshipMemberModal } from './FellowshipMemberModal';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatReadableDate } from '../lib/videoUtils';
import { FELLOWSHIP_MEMBER_ROLES } from '../types/media';
import type {
  FellowshipMemberRecord,
  FellowshipMemberRole,
  MinistryItem,
} from '../types/media';

interface FellowshipMembersPanelProps {
  ministry: MinistryItem;
  allMinistries: MinistryItem[];
  storedMinistryIds: string[];
  user: User;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function FellowshipMembersPanel({
  ministry,
  allMinistries,
  storedMinistryIds,
  user,
}: FellowshipMembersPanelProps) {
  const [members, setMembers] = useState<FellowshipMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | FellowshipMemberRole>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FellowshipMemberRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setErrorMsg('');
    const path = `ministries/${ministry.id}/members`;
    const q = query(
      collection(db, 'ministries', ministry.id, 'members'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: FellowshipMemberRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const rawRole = String(data.role || 'Member');
          const role: FellowshipMemberRole = FELLOWSHIP_MEMBER_ROLES.includes(
            rawRole as FellowshipMemberRole
          )
            ? (rawRole as FellowshipMemberRole)
            : 'Member';
          return {
            id: d.id,
            fullName: String(data.fullName || ''),
            role,
            phone: String(data.phone || ''),
            email: String(data.email || ''),
            notes: String(data.notes || ''),
            joinedDate: String(data.joinedDate || ''),
            ministryId: String(data.ministryId || ministry.id),
            addedByUid: String(data.addedByUid || ''),
            createdAtMs:
              typeof data.createdAt?.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now(),
            updatedAtMs:
              typeof data.updatedAt?.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now(),
          };
        });
        setMembers(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          setErrorMsg('Unable to load fellowship members right now.');
        }
      }
    );

    return unsubscribe;
  }, [ministry.id]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'All' && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, roleFilter]);

  const handleDelete = async (member: FellowshipMemberRecord) => {
    setDeletingId(member.id);
    setErrorMsg('');
    const path = `ministries/${ministry.id}/members/${member.id}`;
    try {
      await deleteDoc(doc(db, 'ministries', ministry.id, 'members', member.id));
      setConfirmDeleteId(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        setErrorMsg('Could not remove member. Please try again.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-sky-200 shadow-xs overflow-hidden">
      <div className="px-6 py-5 bg-gradient-to-r from-[#F0F7FF] via-white to-[#EEF2FF] border-b border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700 inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Admin Only · Member Roster</span>
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0B1F44]">
            {ministry.name} Members{' '}
            <span className="text-base font-normal text-slate-500 tabular-nums">
              ({members.length})
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingMember(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Add Member</span>
        </button>
      </div>

      <div className="p-6 space-y-5">
        {members.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search members by name, phone, or notes..."
                aria-label="Search fellowship members"
                className="w-full h-10 pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear member search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'All' | FellowshipMemberRole)}
              aria-label="Filter members by role"
              className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/25 focus:border-blue-700"
            >
              <option value="All">All Roles</option>
              {FELLOWSHIP_MEMBER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
            {errorMsg}
          </p>
        )}

        {loading ? (
          <div className="space-y-3" aria-hidden="true">
            <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
            <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          </div>
        ) : members.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 space-y-3">
            <Users className="w-8 h-8 text-blue-700/70 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-display text-lg font-semibold text-[#0B1F44]">
                No members recorded yet
              </p>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Add members of {ministry.name} with their roles and private contact details. Only
                you (admin) can see this roster.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMember(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add First Member</span>
            </button>
          </div>
        ) : filteredMembers.length === 0 ? (
          <p className="text-sm text-slate-600 py-6 text-center">
            No members match your current search or role filter.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredMembers.map((member) => {
              const isConfirming = confirmDeleteId === member.id;
              return (
                <li
                  key={member.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className="w-10 h-10 rounded-full bg-blue-100 text-blue-900 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      {getInitials(member.fullName)}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <h3 className="text-sm font-semibold text-[#0B1F44]">{member.fullName}</h3>
                        <span className="text-xs font-medium text-blue-700">{member.role}</span>
                        {member.joinedDate && (
                          <span className="text-xs text-slate-400 tabular-nums">
                            Joined {formatReadableDate(member.joinedDate)}
                          </span>
                        )}
                      </div>

                      {(member.phone || member.email) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          {member.phone && (
                            <a
                              href={`tel:${member.phone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 hover:text-blue-700 tabular-nums"
                            >
                              <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                              <span>{member.phone}</span>
                            </a>
                          )}
                          {member.email && (
                            <a
                              href={`mailto:${member.email}`}
                              className="inline-flex items-center gap-1 hover:text-blue-700 break-all"
                            >
                              <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                              <span>{member.email}</span>
                            </a>
                          )}
                        </div>
                      )}

                      {member.notes && (
                        <p className="text-xs text-slate-500 leading-relaxed">{member.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === member.id}
                          onClick={() => handleDelete(member)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          {deletingId === member.id ? 'Removing...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(member);
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${member.fullName}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-800 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(member.id)}
                          aria-label={`Remove ${member.fullName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {modalOpen && (
        <FellowshipMemberModal
          ministries={allMinistries}
          storedMinistryIds={storedMinistryIds}
          initialMinistryId={ministry.id}
          editingMember={editingMember}
          user={user}
          onClose={() => {
            setModalOpen(false);
            setEditingMember(null);
          }}
        />
      )}
    </div>
  );
}
