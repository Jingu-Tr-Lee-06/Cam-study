'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Plus,
  CheckSquare,
  Square,
  Trash2,
  UserCheck,
  Send,
  Calendar,
} from 'lucide-react';
import type {
  StudySubject,
  SubjectStudyLog,
  DailyPlanner,
  RoomMember,
  AttendanceLog,
  ChatMessage,
  StudyRoom,
} from '@/types/study';
import type { TimerMode } from '@/hooks/useStudyTracker';

interface StudySidebarProps {
  isOpen: boolean;
  // 타이머
  subjects: StudySubject[];
  selectedSubjectId: string | null;
  onSelectSubject: (id: string) => void;
  onAddSubject: (name: string) => Promise<void>;
  studyLogs: SubjectStudyLog[];
  timerMode: TimerMode;
  onChangeTimerMode: (mode: TimerMode) => void;
  isRunning: boolean;
  elapsedInSession: number;
  countdownTarget: number;
  onChangeCountdownTarget: (sec: number) => void;
  myTodayTotalSeconds: number;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  // 플래너 & 캘린더
  selectedDate: string;
  onChangeDate: (date: string) => void;
  planners: DailyPlanner[];
  onAddPlanner: (title: string) => Promise<void>;
  onTogglePlanner: (task: DailyPlanner) => Promise<void>;
  onDeletePlanner: (id: string) => Promise<void>;
  // 출석부
  activeRoom: StudyRoom | null;
  myUserId: string | null;
  roomMembers: RoomMember[];
  attendanceLogs: AttendanceLog[];
  onCheckIn: () => Promise<void>;
  // 채팅
  messages: ChatMessage[];
  onSendMessage: (content: string) => Promise<void>;
}

function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s
  ).padStart(2, '0')}`;
}

export function StudySidebar({
  isOpen,
  subjects,
  selectedSubjectId,
  onSelectSubject,
  onAddSubject,
  studyLogs,
  timerMode,
  onChangeTimerMode,
  isRunning,
  elapsedInSession,
  countdownTarget,
  onChangeCountdownTarget,
  myTodayTotalSeconds,
  onStartTimer,
  onPauseTimer,
  selectedDate,
  onChangeDate,
  planners,
  onAddPlanner,
  onTogglePlanner,
  onDeletePlanner,
  activeRoom,
  myUserId,
  roomMembers,
  attendanceLogs,
  onCheckIn,
  messages,
  onSendMessage,
}: StudySidebarProps) {
  const [activeTab, setActiveTab] = useState<'planner' | 'attendance' | 'chat'>(
    'planner'
  );
  const [newSubjectName, setNewSubjectName] = useState('');
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  if (!isOpen) return null;

  // 현재 선택 과목의 누적 시간 계산
  const currentSubjectBase =
    studyLogs.find((l) => l.subject_id === selectedSubjectId)?.total_seconds ||
    0;
  const currentSubjectTotal =
    currentSubjectBase + (isRunning ? elapsedInSession : 0);

  // 메인 디스플레이 시간 (스톱워치 vs 카운트다운 잔여 시간)
  const displaySeconds =
    timerMode === 'stopwatch'
      ? currentSubjectTotal
      : Math.max(0, countdownTarget - (isRunning ? elapsedInSession : 0));

  const alreadyCheckedIn = attendanceLogs.some((a) => a.user_id === myUserId);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await onAddSubject(newSubjectName);
    setNewSubjectName('');
    setShowAddSubject(false);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onAddPlanner(newTaskTitle);
    setNewTaskTitle('');
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    await onSendMessage(chatInput);
    setChatInput('');
  };

  return (
    <aside className="fixed inset-x-0 top-12 bottom-0 z-30 md:static md:inset-auto md:z-auto w-full md:w-[340px] md:h-full bg-[#09090B] border-l border-[#222226] flex flex-col shrink-0 overflow-hidden">
      {/* 1. 상단 고정: 과목별 스톱워치 & 카운트다운 타이머 */}
      <div className="p-3.5 border-b border-[#222226] bg-[#0C0C0E] shrink-0">
        <div className="flex items-center justify-between text-[11px] text-[#71717A] mb-2">
          <span>오늘 총 순공 시간</span>
          <span className="font-mono text-white font-medium text-[12px]">
            {formatHMS(myTodayTotalSeconds)}
          </span>
        </div>

        {/* 스톱워치 / 카운트다운 모드 전환 */}
        <div className="grid grid-cols-2 border border-[#27272A] mb-2.5">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onChangeTimerMode('stopwatch')}
            className={`py-1 text-[11px] transition-colors ${
              timerMode === 'stopwatch'
                ? 'bg-white text-[#09090B] font-medium'
                : 'bg-[#09090B] text-[#71717A] hover:text-white'
            }`}
          >
            스톱워치
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onChangeTimerMode('countdown')}
            className={`py-1 text-[11px] transition-colors ${
              timerMode === 'countdown'
                ? 'bg-white text-[#09090B] font-medium'
                : 'bg-[#09090B] text-[#71717A] hover:text-white'
            }`}
          >
            카운트다운
          </button>
        </div>

        {/* 카운트다운 프리셋 버튼 */}
        {timerMode === 'countdown' && (
          <div className="grid grid-cols-3 gap-1 mb-2.5">
            {[25, 50, 80].map((min) => (
              <button
                key={min}
                type="button"
                disabled={isRunning}
                onClick={() => onChangeCountdownTarget(min * 60)}
                className={`py-1 text-[10px] font-mono border ${
                  countdownTarget === min * 60
                    ? 'border-white text-white'
                    : 'border-[#27272A] text-[#71717A] hover:text-white'
                }`}
              >
                {min}MIN
              </button>
            ))}
          </div>
        )}

        {/* 대형 디지털 타이머 숫자 */}
        <div className="py-2 text-center border border-[#222226] bg-[#09090B] mb-2.5">
          <div className="font-mono text-[28px] tracking-wider text-white font-light">
            {formatHMS(displaySeconds)}
          </div>
        </div>

        {/* 과목 선택 + 시작/일시정지 컨트롤 */}
        <div className="flex items-center gap-1.5">
          <select
            value={selectedSubjectId || ''}
            disabled={isRunning}
            onChange={(e) => onSelectSubject(e.target.value)}
            className="flex-1 bg-[#09090B] border border-[#27272A] px-2.5 py-1.5 text-[12px] text-white focus:outline-none"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id} className="bg-[#09090B]">
                {sub.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowAddSubject(!showAddSubject)}
            className="p-2 border border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-white"
            title="과목 추가"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={onPauseTimer}
              className="px-3.5 py-1.5 bg-red-500 text-white text-[12px] font-medium flex items-center gap-1 hover:bg-red-600"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>정지</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartTimer}
              className="px-3.5 py-1.5 bg-white text-[#09090B] text-[12px] font-medium flex items-center gap-1 hover:bg-[#E4E4E7]"
            >
              <Play className="w-3.5 h-3.5" />
              <span>시작</span>
            </button>
          )}
        </div>

        {/* 새 과목 입력 폼 */}
        {showAddSubject && (
          <form onSubmit={handleCreateSubject} className="flex gap-1 mt-2">
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="새 과목명 (예: 모의고사)"
              className="flex-1 bg-[#09090B] border border-[#27272A] px-2 py-1 text-[11px] text-white focus:outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-white text-[#09090B] text-[11px] font-medium"
            >
              추가
            </button>
          </form>
        )}
      </div>

      {/* 2. 중단 탭 네비게이션 (플래너 · 출석부 · 채팅) */}
      <div className="grid grid-cols-3 border-b border-[#222226] bg-[#09090B] shrink-0">
        {[
          { id: 'planner', label: '플래너' },
          { id: 'attendance', label: '출석부' },
          { id: 'chat', label: '그룹채팅' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() =>
              setActiveTab(tab.id as 'planner' | 'attendance' | 'chat')
            }
            className={`py-2 text-[12px] border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-white text-white font-medium'
                : 'border-transparent text-[#71717A] hover:text-[#E4E4E7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3. 하단 탭 콘텐츠 영역 */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col">
        {/* TAB 1: 일일 공부 플래너 & 캘린더 */}
        {activeTab === 'planner' && (
          <div className="flex-1 flex flex-col gap-2.5 min-h-0">
            <div className="flex items-center justify-between border border-[#27272A] bg-[#0C0C0E] px-2.5 py-1.5 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                <Calendar className="w-3.5 h-3.5" />
                <span>날짜 선택</span>
              </div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="bg-transparent text-[11px] font-mono text-white focus:outline-none"
              />
            </div>

            <form onSubmit={handleCreateTask} className="flex gap-1.5 shrink-0">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="오늘 공부 목표 입력..."
                className="flex-1 bg-[#0C0C0E] border border-[#27272A] px-2.5 py-1.5 text-[12px] text-white focus:outline-none focus:border-[#71717A]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-white text-[#09090B] text-[11px] font-medium hover:bg-[#E4E4E7]"
              >
                등록
              </button>
            </form>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {planners.length === 0 ? (
                <div className="text-center text-[11px] text-[#52525B] py-8">
                  등록된 공부 계획이 없습니다.
                </div>
              ) : (
                planners.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 border border-[#222226] bg-[#0C0C0E] px-2.5 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onTogglePlanner(task)}
                      className="flex items-center gap-2 text-left flex-1 min-w-0"
                    >
                      {task.is_completed ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                      )}
                      <span
                        className={`text-[12px] truncate ${
                          task.is_completed
                            ? 'line-through text-[#52525B]'
                            : 'text-[#E4E4E7]'
                        }`}
                      >
                        {task.task_title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlanner(task.id)}
                      className="text-[#52525B] hover:text-red-400 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: 스터디그룹 출석부 */}
        {activeTab === 'attendance' && (
          <div className="flex-1 flex flex-col gap-3">
            {!activeRoom ? (
              <div className="text-center text-[11px] text-[#52525B] py-8">
                상단에서 스터디그룹을 생성하거나 가입해 주세요.
              </div>
            ) : (
              <>
                <div className="border border-[#222226] bg-[#0C0C0E] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-[#71717A]">
                      목표 출석 시각
                    </div>
                    <div className="font-mono text-[14px] text-white mt-0.5">
                      {activeRoom.target_checkin_time.slice(0, 5)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyCheckedIn}
                    onClick={onCheckIn}
                    className={`px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 ${
                      alreadyCheckedIn
                        ? 'border border-[#27272A] text-emerald-400 bg-[#09090B]'
                        : 'bg-white text-[#09090B] hover:bg-[#E4E4E7]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{alreadyCheckedIn ? '출석 완료' : '오늘 출석 체크'}</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {roomMembers.map((member) => {
                    const log = attendanceLogs.find(
                      (a) => a.user_id === member.user_id
                    );
                    const timeText = log
                      ? new Date(log.checked_in_at).toLocaleTimeString('ko-KR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '--:--';

                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between border border-[#222226] bg-[#0C0C0E] px-2.5 py-2 text-[12px]"
                      >
                        <span className="text-[#E4E4E7]">
                          {member.profile?.nickname || '수험생'}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="text-[#71717A]">{timeText}</span>
                          {log ? (
                            <span
                              className={
                                log.status === 'present'
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }
                            >
                              {log.status === 'present' ? '정시' : '지각'}
                            </span>
                          ) : (
                            <span className="text-[#52525B]">미출석</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: 스터디그룹 실시간 채팅 */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden min-h-0">
            {!activeRoom ? (
              <div className="text-center text-[11px] text-[#52525B] py-8">
                스터디그룹에 참여하면 채팅을 이용할 수 있습니다.
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`text-[12px] ${
                        msg.message_type === 'system'
                          ? 'border border-amber-900/50 bg-amber-950/20 px-2.5 py-1.5 text-amber-300 text-[11px]'
                          : 'border border-[#222226] bg-[#0C0C0E] px-2.5 py-1.5'
                      }`}
                    >
                      {msg.message_type === 'user' && (
                        <div className="flex items-center justify-between text-[10px] text-[#71717A] mb-0.5">
                          <span className="text-[#A1A1AA] font-medium">
                            {msg.nickname}
                          </span>
                          <span className="font-mono">
                            {new Date(msg.created_at).toLocaleTimeString(
                              'ko-KR',
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                          </span>
                        </div>
                      )}
                      <div className="text-[#E4E4E7] break-words">
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendChat} className="flex gap-1.5 shrink-0">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="스터디원에게 메시지..."
                    className="flex-1 bg-[#0C0C0E] border border-[#27272A] px-2.5 py-1.5 text-[12px] text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-white text-[#09090B] hover:bg-[#E4E4E7]"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>

      {/* 4. 최하단 브랜드 푸터 (모바일/태블릿 Safe Area 확보) */}
      <div className="min-h-7 pb-safe border-t border-[#222226] px-3 py-1 flex items-center justify-between text-[10px] font-mono text-[#52525B] shrink-0">
        <span>JH&apos;s SW Lab</span>
        <span>devlee92736@gmail.com</span>
      </div>
    </aside>
  );
}