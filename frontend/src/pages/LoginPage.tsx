import { useState } from 'react';
import { Network } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

const DEMO_ACCOUNTS = [
  { label: '과제책임자 (소유자)', email: 'pm@research.kr' },
  { label: '주제1 담당 (편집자)', email: 'lee@research.kr' },
  { label: '주제2 담당 (편집자)', email: 'park@research.kr' },
  { label: '외부 자문 (댓글러)', email: 'advisor@research.kr' },
];

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('pm@research.kr');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
            <Network className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">연구 데이터 흐름도</h1>
            <p className="text-xs text-slate-500">5개년 연구과제 공동 작성 웹서비스</p>
          </div>
        </div>

        <div className="mb-5 flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-md py-1.5 ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 rounded-md py-1.5 ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            회원가입
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {mode === 'register' && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">이름</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 홍길동 (주제3 담당)"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-700">이메일</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-700">비밀번호</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? '처리 중...' : mode === 'login' ? '로그인' : '계정 생성'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <div className="mb-2 text-[11px] font-semibold text-slate-500">
              시연용 계정 빠른 입력 (비밀번호: password123)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('password123');
                  }}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-left text-[11px] hover:border-blue-300 hover:bg-blue-50"
                >
                  <div className="font-semibold text-slate-700">{acc.label}</div>
                  <div className="truncate text-slate-400">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
