import { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { ROLE_META, type ProjectMember, type ProjectRole } from '@timeline/shared';
import { apiFetch } from '../../api/client';

interface ShareModalProps {
  projectId: string;
  members: ProjectMember[];
  isOwner: boolean;
  onMembersChange: (members: ProjectMember[]) => void;
  onClose: () => void;
}

export function ShareModal({
  projectId,
  members,
  isOwner,
  onMembersChange,
  onClose,
}: ShareModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ProjectRole>('EDITOR');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<{ members: ProjectMember[] }>(
        `/api/projects/${projectId}/members`,
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), role }),
        },
      );
      onMembersChange(data.members);
      setEmail('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (memberId: string, nextRole: ProjectRole) => {
    try {
      const data = await apiFetch<{ members: ProjectMember[] }>(
        `/api/projects/${projectId}/members/${memberId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role: nextRole }),
        },
      );
      onMembersChange(data.members);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRemove = async (memberId: string) => {
    try {
      const data = await apiFetch<{ members: ProjectMember[] }>(
        `/api/projects/${projectId}/members/${memberId}`,
        { method: 'DELETE' },
      );
      onMembersChange(data.members);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">공유 및 멤버 권한 관리</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}

          {isOwner && (
            <form onSubmit={handleInvite} className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="초대할 팀원 이메일"
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as ProjectRole)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              >
                {(Object.keys(ROLE_META) as ProjectRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                초대
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: m.user.avatarColor }}
                  >
                    {m.user.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-800">{m.user.name}</div>
                    <div className="truncate text-[11px] text-slate-500">{m.user.email}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {isOwner ? (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value as ProjectRole)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-[11px]"
                      >
                        {(Object.keys(ROLE_META) as ProjectRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_META[r].label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleRemove(m.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {ROLE_META[m.role].label}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-500">
            <strong>역할 안내:</strong> 소유자(전체 관리) · 편집자(캔버스/스냅샷) · 댓글러(조회+댓글) · 뷰어(읽기 전용)
          </div>
        </div>
      </div>
    </div>
  );
}
