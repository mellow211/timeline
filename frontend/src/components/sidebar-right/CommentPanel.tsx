import { useMemo, useState } from 'react';
import { Check, Reply, Send, Trash2 } from 'lucide-react';
import type { CommentItem, ProjectMember } from '@timeline/shared';

interface CommentPanelProps {
  targetType: 'NODE' | 'EDGE' | null;
  targetId: string | null;
  targetLabel: string | null;
  comments: CommentItem[];
  members: ProjectMember[];
  currentUserId: string;
  canComment: boolean;
  onAddComment: (payload: {
    targetType: 'NODE' | 'EDGE';
    targetId: string;
    parentId?: string | null;
    body: string;
    mentions: string[];
  }) => Promise<void>;
  onToggleResolve: (commentId: string, resolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

export function CommentPanel({
  targetType,
  targetId,
  targetLabel,
  comments,
  members,
  currentUserId,
  canComment,
  onAddComment,
  onToggleResolve,
  onDeleteComment,
}: CommentPanelProps) {
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const targetComments = useMemo(() => {
    if (!targetType || !targetId) return [];
    return comments.filter(
      (c) => c.targetType === targetType && c.targetId === targetId,
    );
  }, [comments, targetType, targetId]);

  const roots = useMemo(
    () =>
      targetComments.filter(
        (c) => !c.parentId && (showResolved || !c.resolved),
      ),
    [targetComments, showResolved],
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, CommentItem[]>();
    for (const c of targetComments) {
      if (!c.parentId) continue;
      const list = map.get(c.parentId) ?? [];
      list.push(c);
      map.set(c.parentId, list);
    }
    return map;
  }, [targetComments]);

  const mentionMatch = body.match(/@([^\s@]*)$/);
  const mentionSuggestions = useMemo(() => {
    if (!mentionMatch) return [];
    const q = mentionMatch[1].toLowerCase();
    return members.filter((m) => m.user.name.toLowerCase().includes(q)).slice(0, 4);
  }, [mentionMatch, members]);

  const insertMention = (name: string) => {
    const shortName = name.split(' ')[0];
    setBody((prev) => prev.replace(/@([^\s@]*)$/, `@${shortName} `));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetType || !targetId || !body.trim() || submitting) return;

    const mentionedIds = members
      .filter((m) => body.includes(`@${m.user.name.split(' ')[0]}`))
      .map((m) => m.userId);

    setSubmitting(true);
    try {
      await onAddComment({
        targetType,
        targetId,
        parentId: replyTo,
        body: body.trim(),
        mentions: mentionedIds,
      });
      setBody('');
      setReplyTo(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (!targetType || !targetId) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">댓글 대상 선택 필요</p>
        <p className="mt-1 leading-relaxed">
          노드나 엣지를 선택하면 해당 요소의 스레드 댓글을 보고
          <br />
          @멘션으로 논의할 수 있습니다.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-slate-400">
            {targetType === 'NODE' ? '노드 댓글' : '흐름 댓글'}
          </div>
          <div className="truncate font-bold text-slate-800">{targetLabel}</div>
        </div>
        <label className="flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
          />
          해결 포함
        </label>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {roots.length === 0 ? (
          <p className="py-8 text-center text-slate-400">아직 댓글이 없습니다.</p>
        ) : (
          roots.map((root) => {
            const replies = repliesByParent.get(root.id) ?? [];
            return (
              <div
                key={root.id}
                className={`rounded-xl border p-2.5 ${
                  root.resolved
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                      style={{ backgroundColor: root.author.avatarColor }}
                    >
                      {root.author.name.slice(0, 1)}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {root.author.name.split(' ')[0]}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(root.createdAt).toLocaleDateString('ko-KR')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {canComment && (
                      <button
                        onClick={() => onToggleResolve(root.id, !root.resolved)}
                        title={root.resolved ? '미해결로 변경' : '해결 처리'}
                        className={`rounded p-1 ${
                          root.resolved
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-emerald-600'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {root.authorId === currentUserId && (
                      <button
                        onClick={() => onDeleteComment(root.id)}
                        title="삭제"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-700">
                  {root.body}
                </p>

                {canComment && (
                  <button
                    onClick={() => setReplyTo(root.id)}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    <Reply className="h-3 w-3" />
                    답글
                  </button>
                )}

                {replies.length > 0 && (
                  <div className="mt-2 space-y-2 border-l-2 border-slate-200 pl-2.5">
                    {replies.map((reply) => (
                      <div key={reply.id} className="rounded-lg bg-slate-50 p-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700">
                            {reply.author.name.split(' ')[0]}
                          </span>
                          {reply.authorId === currentUserId && (
                            <button
                              onClick={() => onDeleteComment(reply.id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-slate-600">{reply.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {canComment && (
        <form onSubmit={handleSubmit} className="relative border-t border-slate-200 bg-slate-50 p-2.5">
          {replyTo && (
            <div className="mb-1.5 flex items-center justify-between rounded bg-blue-50 px-2 py-1 text-[11px] text-blue-700">
              <span>답글 작성 중</span>
              <button type="button" onClick={() => setReplyTo(null)} className="font-bold">
                취소
              </button>
            </div>
          )}

          {mentionSuggestions.length > 0 && (
            <div className="absolute bottom-full left-2.5 right-2.5 mb-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
              {mentionSuggestions.map((m) => (
                <button
                  key={m.userId}
                  type="button"
                  onClick={() => insertMention(m.user.name)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-blue-50"
                >
                  <span
                    className="h-4 w-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
                    style={{ backgroundColor: m.user.avatarColor }}
                  >
                    {m.user.name.slice(0, 1)}
                  </span>
                  <span>{m.user.name}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-1.5">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="댓글 입력 (@이름으로 멘션)"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!body.trim() || submitting}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
