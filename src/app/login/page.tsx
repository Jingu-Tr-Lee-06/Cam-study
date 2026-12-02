'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      if (isSignUp) {
        const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              nickname: nickname.trim() || email.split('@')[0],
              phone_number: cleanPhone || null,
            },
          },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }

      router.push('/');
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '인증 처리 중 오류가 발생했습니다.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#09090B] text-[#E4E4E7] flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] border border-[#222226] bg-[#0C0C0E] p-6">
        <div className="border-b border-[#222226] pb-4 mb-5">
          <div className="text-[11px] font-mono text-[#71717A] tracking-wider uppercase">
            IMYONG CAM STUDY
          </div>
          <h1 className="text-[16px] font-medium text-white mt-1">
            {isSignUp ? '수험생 계정 생성' : '스터디룸 로그인'}
          </h1>
          <p className="text-[12px] text-[#71717A] mt-1">
            브라우저 로그인 상태가 자동으로 유지됩니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isSignUp && (
            <>
              <div>
                <label className="block text-[11px] text-[#A1A1AA] mb-1">
                  닉네임 (스터디 표시명)
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="예: 이진호 (컴교)"
                  className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#A1A1AA] mb-1">
                  휴대폰 번호 (1시간 미활동 알림 수신용)
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01012345678"
                  className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white font-mono focus:outline-none focus:border-[#71717A]"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              이메일
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              비밀번호 (6자 이상)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          {errorMsg && (
            <div className="border border-red-900/60 bg-red-950/20 px-3 py-2 text-[12px] text-red-400">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white text-[#09090B] font-medium text-[13px] py-2.5 hover:bg-[#E4E4E7] transition-colors disabled:opacity-50 mt-2"
          >
            {loading
              ? '처리 중...'
              : isSignUp
              ? '가입하고 스터디 시작하기'
              : '로그인'}
          </button>
        </form>

        <div className="border-t border-[#222226] mt-5 pt-4 flex items-center justify-between text-[12px] text-[#71717A]">
          <span>{isSignUp ? '이미 계정이 있으신가요?' : '처음 오셨나요?'}</span>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setErrorMsg('');
            }}
            className="text-[#E4E4E7] underline underline-offset-4 hover:text-white"
          >
            {isSignUp ? '로그인으로 전환' : '회원가입'}
          </button>
        </div>
      </div>
    </div>
  );
}