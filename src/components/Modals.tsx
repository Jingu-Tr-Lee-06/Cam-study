'use client';

import { useState, useEffect } from 'react';
import { X, Send } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile, StudyRoom } from '@/types/study';
import type { BurnInSettings } from '@/hooks/useBurnInGuard';

/* 1. 새 스터디그룹 생성 모달 */
export function CreateGroupModal({
  isOpen,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    password: string,
    checkinTime: string
  ) => Promise<string>;
}) {
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [checkinTime, setCheckinTime] = useState('08:30');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !password.trim()) return;
    setLoading(true);
    setError('');
    try {
      await onCreate(title, password, `${checkinTime}:00`);
      setTitle('');
      setPassword('');
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : '그룹 생성에 실패했습니다.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-[380px] bg-[#0C0C0E] border border-[#27272A] p-5">
        <div className="flex items-center justify-between border-b border-[#222226] pb-3 mb-4">
          <h2 className="text-[14px] font-medium text-white">
            새 스터디그룹 개설
          </h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              그룹명
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2027 정보·컴퓨터 임용 기상스터디"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              입장 비밀번호 (가입 시 필수 입력)
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호 설정"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              목표 출석 기준 시각
            </label>
            <input
              type="time"
              required
              value={checkinTime}
              onChange={(e) => setCheckinTime(e.target.value)}
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] font-mono text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          {error && <div className="text-[12px] text-red-400">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white text-[#09090B] font-medium text-[12px] py-2.5 hover:bg-[#E4E4E7] disabled:opacity-50"
          >
            {loading ? '생성 중...' : '그룹 생성하기'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* 2. 기존 스터디그룹 비밀번호 가입 모달 */
export function JoinGroupModal({
  isOpen,
  onClose,
  allRooms,
  myRooms,
  onJoin,
}: {
  isOpen: boolean;
  onClose: () => void;
  allRooms: StudyRoom[];
  myRooms: StudyRoom[];
  onJoin: (roomId: string, password: string) => Promise<boolean>;
}) {
  const availableRooms = allRooms.filter(
    (r) => !myRooms.some((m) => m.id === r.id)
  );
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (availableRooms.length > 0 && !selectedRoomId) {
      setSelectedRoomId(availableRooms[0].id);
    }
  }, [availableRooms, selectedRoomId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !password) return;
    setLoading(true);
    setError('');
    try {
      await onJoin(selectedRoomId, password);
      setPassword('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '가입에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-[380px] bg-[#0C0C0E] border border-[#27272A] p-5">
        <div className="flex items-center justify-between border-b border-[#222226] pb-3 mb-4">
          <h2 className="text-[14px] font-medium text-white">
            스터디그룹 가입
          </h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {availableRooms.length === 0 ? (
          <div className="text-[12px] text-[#71717A] py-6 text-center">
            가입 가능한 다른 스터디그룹이 없습니다. 새 그룹을 생성해 보세요!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[11px] text-[#A1A1AA] mb-1">
                가입할 그룹 선택
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none"
              >
                {availableRooms.map((room) => (
                  <option key={room.id} value={room.id} className="bg-[#09090B]">
                    {room.title} (출석 {room.target_checkin_time.slice(0, 5)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#A1A1AA] mb-1">
                그룹 비밀번호
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="방장이 설정한 비밀번호 입력"
                className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] text-white focus:outline-none focus:border-[#71717A]"
              />
            </div>

            {error && <div className="text-[12px] text-red-400">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-white text-[#09090B] font-medium text-[12px] py-2.5 hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              {loading ? '확인 중...' : '비밀번호 확인 후 가입'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* 3. 스마트폰 SMS 알림 수신 설정 모달 */
export function SmsGatewayModal({
  isOpen,
  onClose,
  myProfile,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  myProfile: Profile | null;
  onSaved: () => void;
}) {
  const supabase = createClient();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (myProfile) {
      setPhoneNumber(myProfile.phone_number || '');
      setEnabled(myProfile.sms_alert_enabled);
    }
  }, [myProfile]);

  if (!isOpen || !myProfile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');

    const { error } = await supabase
      .from('profiles')
      .update({
        phone_number: cleanPhone || null,
        sms_alert_enabled: enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', myProfile.id);

    setSaving(false);
    if (error) {
      setStatusMsg(`저장 실패: ${error.message}`);
    } else {
      setStatusMsg('알림 수신 번호가 저장되었습니다.');
      onSaved();
    }
  };

  const handleTestSms = async () => {
    setTesting(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/alert/inactive', {
        method: 'POST',
      });
      const data = await res.json();
      if (data.sent) {
        setStatusMsg(`테스트 문자 발송 완료 (${data.to})`);
      } else {
        setStatusMsg(data.reason || data.error || '발송 대기/제외');
      }
    } catch {
      setStatusMsg('서버 호출 중 오류가 발생했습니다.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-[400px] bg-[#0C0C0E] border border-[#27272A] p-5">
        <div className="flex items-center justify-between border-b border-[#222226] pb-3 mb-4">
          <h2 className="text-[14px] font-medium text-white">
            1시간 무움직임 경고 문자 설정
          </h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-[#71717A] leading-relaxed mb-4">
          공부 중 상태에서 1시간 동안 웹캠 움직임이 없으면 스터디 채팅방 경고와
          함께 등록된 휴대폰 번호로 깨우기 문자가 발송됩니다. (관리자 번호는
          발송 대상에서 자동 제외)
        </p>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="flex items-center justify-between border border-[#222226] bg-[#09090B] px-3 py-2">
            <span className="text-[12px] text-[#E4E4E7]">
              무움직임 SMS 알림 수신
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-white w-4 h-4"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              수신할 내 휴대폰 번호
            </label>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="01012345678"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[13px] font-mono text-white focus:outline-none focus:border-[#71717A]"
            />
          </div>

          {statusMsg && (
            <div className="text-[11px] text-amber-300 border border-[#27272A] bg-[#09090B] px-3 py-2">
              {statusMsg}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestSms}
              className="px-3 py-2 border border-[#27272A] bg-[#09090B] text-[12px] text-[#E4E4E7] hover:border-white flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testing ? '확인중...' : '상태 테스트'}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-white text-[#09090B] font-medium text-[12px] py-2 hover:bg-[#E4E4E7]"
            >
              {saving ? '저장 중...' : '저장하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 4. Notion 오늘의 공부 일지 자동 발행 모달 */
export function NotionPublishModal({
  isOpen,
  onClose,
  studyDate,
  totalStudyText,
  subjectBreakdown,
  completedTasks,
}: {
  isOpen: boolean;
  onClose: () => void;
  studyDate: string;
  totalStudyText: string;
  subjectBreakdown: { name: string; durationText: string }[];
  completedTasks: string[];
}) {
  const [notionToken, setNotionToken] = useState('');
  const [databaseId, setDatabaseId] = useState('');
  const [reflection, setReflection] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultMsg, setResultMsg] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setNotionToken(localStorage.getItem('camstudy_notion_token') || '');
      setDatabaseId(localStorage.getItem('camstudy_notion_db') || '');
    }
  }, []);

  if (!isOpen) return null;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResultMsg('');

    localStorage.setItem('camstudy_notion_token', notionToken.trim());
    localStorage.setItem('camstudy_notion_db', databaseId.trim());

    try {
      const res = await fetch('/api/notion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notionToken,
          databaseId,
          studyDate,
          totalStudyText,
          subjectBreakdown,
          completedTasks,
          reflection,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '발행 실패');
      setResultMsg('Notion 데이터베이스에 오늘의 공부 일지가 발행되었습니다!');
      setReflection('');
    } catch (err: unknown) {
      setResultMsg(
        err instanceof Error ? err.message : '오류가 발생했습니다.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-[440px] bg-[#0C0C0E] border border-[#27272A] p-5">
        <div className="flex items-center justify-between border-b border-[#222226] pb-3 mb-4">
          <h2 className="text-[14px] font-medium text-white">
            Notion 오늘의 공부 일지 블로깅
          </h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="border border-[#222226] bg-[#09090B] p-3 mb-3.5 text-[11px] space-y-1">
          <div className="flex justify-between text-[#A1A1AA]">
            <span>기록 날짜</span>
            <span className="font-mono text-white">{studyDate}</span>
          </div>
          <div className="flex justify-between text-[#A1A1AA]">
            <span>총 순공 시간</span>
            <span className="font-mono text-white">{totalStudyText}</span>
          </div>
          <div className="flex justify-between text-[#A1A1AA]">
            <span>완료한 플래너</span>
            <span className="font-mono text-white">
              {completedTasks.length}건
            </span>
          </div>
        </div>

        <form onSubmit={handlePublish} className="space-y-3">
          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              Notion Integration Token (secret_... / ntn_...)
            </label>
            <input
              type="password"
              required
              value={notionToken}
              onChange={(e) => setNotionToken(e.target.value)}
              placeholder="ntn_..."
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-1.5 text-[12px] font-mono text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              Notion Database ID
            </label>
            <input
              type="text"
              required
              value={databaseId}
              onChange={(e) => setDatabaseId(e.target.value)}
              placeholder="32자리 데이터베이스 ID"
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-1.5 text-[12px] font-mono text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              오늘의 학습 회고 / 메모
            </label>
            <textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="오늘 부족했던 전공 개념이나 내일 복습할 내용을 적어주세요."
              className="w-full bg-[#09090B] border border-[#27272A] px-3 py-2 text-[12px] text-white focus:outline-none resize-none"
            />
          </div>

          {resultMsg && (
            <div className="text-[11px] text-emerald-300 border border-[#27272A] bg-[#09090B] px-3 py-2">
              {resultMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white text-[#09090B] font-medium text-[12px] py-2.5 hover:bg-[#E4E4E7] disabled:opacity-50"
          >
            {loading ? 'Notion에 발행 중...' : 'Notion에 공부 기록 발행하기'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* 파일 맨 아래에 추가: 5. 디스플레이 소자 보호(번인 방지) 설정 모달 */
export function BurnInSettingsModal({
  isOpen,
  onClose,
  settings,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  settings: BurnInSettings;
  onSave: (next: BurnInSettings) => void;
}) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [idleSeconds, setIdleSeconds] = useState(settings.idleSeconds);
  const [brightness, setBrightness] = useState(settings.brightness);

  useEffect(() => {
    setEnabled(settings.enabled);
    setIdleSeconds(settings.idleSeconds);
    setBrightness(settings.brightness);
  }, [settings]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ enabled, idleSeconds, brightness });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-[380px] bg-[#0C0C0E] border border-[#27272A] p-5">
        <div className="flex items-center justify-between border-b border-[#222226] pb-3 mb-4">
          <h2 className="text-[14px] font-medium text-white">
            화면 소자 보호 (자동 절전/감광) 설정
          </h2>
          <button onClick={onClose} className="text-[#71717A] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-[#71717A] leading-relaxed mb-4">
          장시간 캠스터디 중 입력이 없으면 흰색 버튼을 다크 색상으로 낮추고
          전체 화면 밝기를 줄여 모니터 소자 보호와 눈의 피로를 줄입니다.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between border border-[#222226] bg-[#09090B] px-3 py-2">
            <span className="text-[12px] text-[#E4E4E7]">
              자동 화면 보호 모드 사용
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-white w-4 h-4"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1.5">
              무조작 대기 시간
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[5, 10, 30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setIdleSeconds(sec)}
                  className={`py-1.5 text-[11px] font-mono border ${
                    idleSeconds === sec
                      ? 'border-white bg-white text-[#09090B] font-medium'
                      : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                  }`}
                >
                  {sec}초
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1.5">
              <span>보호 모드 화면 밝기</span>
              <span className="font-mono text-white">
                {Math.round(brightness * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={0.95}
              step={0.05}
              disabled={!enabled}
              value={brightness}
              onChange={(e) => setBrightness(parseFloat(e.target.value))}
              className="w-full accent-white cursor-pointer"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-white text-[#09090B] font-medium text-[12px] py-2.5 hover:bg-[#E4E4E7]"
          >
            설정 적용하기
          </button>
        </form>
      </div>
    </div>
  );
}