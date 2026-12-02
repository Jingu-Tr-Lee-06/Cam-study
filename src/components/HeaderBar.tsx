'use client';

import {
  Plus,
  KeyRound,
  Users,
  Smartphone,
  BookOpen,
  Moon,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  LogOut,
} from 'lucide-react';
import type { ActivityStatus, StudyRoom } from '@/types/study';

export type ViewMode = 'group' | 'public';

interface HeaderBarProps {
  myRooms: StudyRoom[];
  activeRoomId: string | null;
  viewMode: ViewMode;
  onSelectRoom: (roomId: string) => void;
  onSelectPublicView: () => void;
  onOpenCreateModal: () => void;
  onOpenJoinModal: () => void;
  myStatus: ActivityStatus;
  onChangeStatus: (status: ActivityStatus) => void;
  inactiveSeconds: number;
  onOpenSmsModal: () => void;
  onOpenNotionModal: () => void;
  onOpenBurnInModal: () => void;
  burnInEnabled: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onLogout: () => void;
}

const STATUS_OPTIONS: { value: ActivityStatus; label: string; dot: string }[] = [
  { value: 'online', label: '공부중', dot: 'bg-emerald-400' },
  { value: 'resting', label: '휴식중', dot: 'bg-amber-400' },
  { value: 'developing', label: '개발중', dot: 'bg-sky-400' },
  { value: 'offline', label: '오프라인', dot: 'bg-zinc-500' },
];

export function HeaderBar({
  myRooms,
  activeRoomId,
  viewMode,
  onSelectRoom,
  onSelectPublicView,
  onOpenCreateModal,
  onOpenJoinModal,
  myStatus,
  onChangeStatus,
  inactiveSeconds,
  onOpenSmsModal,
  onOpenNotionModal,
  onOpenBurnInModal,
  burnInEnabled,
  isFullscreen,
  onToggleFullscreen,
  isSidebarOpen,
  onToggleSidebar,
  onLogout,
}: HeaderBarProps) {
  const currentStatus =
    STATUS_OPTIONS.find((s) => s.value === myStatus) || STATUS_OPTIONS[0];

  const inactiveMin = Math.floor(inactiveSeconds / 60);

  return (
    <header className="h-12 w-full bg-[#09090B] border-b border-[#222226] px-3 flex items-center justify-between gap-2 shrink-0 select-none">
      {/* 좌측: 브랜드 + 다중 그룹 스위처 + 전체 공개 뷰 + 그룹 생성/가입 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="text-[12px] font-mono font-semibold text-white tracking-wider pr-2 border-r border-[#222226] shrink-0">
          CAM.STUDY
        </span>

        {/* 가입된 스터디그룹 탭 목록 */}
        <div className="flex items-center gap-1">
          {myRooms.map((room) => {
            const isActive = viewMode === 'group' && activeRoomId === room.id;
            return (
              <button
                key={room.id}
                onClick={() => onSelectRoom(room.id)}
                className={`px-2.5 py-1 text-[12px] border transition-colors shrink-0 ${
                  isActive
                    ? 'border-white bg-white text-[#09090B] font-medium'
                    : 'border-[#27272A] bg-[#0C0C0E] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
                }`}
              >
                {room.title}
              </button>
            );
          })}

          {/* 전체 공개 인원 뷰 탭 */}
          <button
            onClick={onSelectPublicView}
            className={`px-2.5 py-1 text-[12px] border flex items-center gap-1.5 transition-colors shrink-0 ${
              viewMode === 'public'
                ? 'border-white bg-white text-[#09090B] font-medium'
                : 'border-[#27272A] bg-[#0C0C0E] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>전체 공개 인원</span>
          </button>
        </div>

        {/* 그룹 생성 & 비밀번호 가입 버튼 */}
        <div className="flex items-center gap-1 pl-2 border-l border-[#222226] shrink-0">
          <button
            onClick={onOpenCreateModal}
            className="px-2 py-1 text-[11px] border border-[#27272A] text-[#E4E4E7] hover:border-white flex items-center gap-1 transition-colors"
            title="새 스터디그룹 개설"
          >
            <Plus className="w-3 h-3" />
            <span>생성</span>
          </button>
          <button
            onClick={onOpenJoinModal}
            className="px-2 py-1 text-[11px] border border-[#27272A] text-[#E4E4E7] hover:border-white flex items-center gap-1 transition-colors"
            title="비밀번호로 기존 그룹 가입"
          >
            <KeyRound className="w-3 h-3" />
            <span>가입</span>
          </button>
        </div>
      </div>

      {/* 우측: 활동 상태 · 무움직임 경과 · SMS 설정 · Notion 발행 · 화면보호 · 전체화면 · 사이드바 토글 */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* 활동 상태 선택 */}
        <div className="flex items-center gap-1.5 border border-[#27272A] bg-[#0C0C0E] px-2 py-1">
          <span className={`w-2 h-2 rounded-full ${currentStatus.dot}`} />
          <select
            value={myStatus}
            onChange={(e) => onChangeStatus(e.target.value as ActivityStatus)}
            className="bg-transparent text-[11px] text-[#E4E4E7] focus:outline-none cursor-pointer"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[#09090B] text-white"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* 스마트폰 SMS 게이트웨이 알림 설정 버튼 */}
        <button
          onClick={onOpenSmsModal}
          className="px-2.5 py-1 text-[11px] border border-[#27272A] bg-[#0C0C0E] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46] flex items-center gap-1.5 transition-colors"
          title="1시간 무움직임 감지 시 문자 알림 설정"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="font-mono">
            {myStatus === 'resting' || myStatus === 'offline'
              ? '감지대기'
              : `정지 ${inactiveMin}m/60m`}
          </span>
        </button>

        {/* Notion 오늘의 공부 일지 발행 버튼 */}
        <button
          onClick={onOpenNotionModal}
          className="px-2.5 py-1 text-[11px] border border-[#27272A] bg-[#0C0C0E] text-[#E4E4E7] hover:border-white flex items-center gap-1.5 transition-colors"
          title="오늘의 순공 시간 및 회고 Notion 자동 발행"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Notion 기록</span>
        </button>

        {/* 소자 보호(자동 감광) 설정 버튼 */}
        <button
          onClick={onOpenBurnInModal}
          className={`p-1.5 border bg-[#0C0C0E] transition-colors ${
            burnInEnabled
              ? 'border-[#27272A] text-[#E4E4E7] hover:border-white'
              : 'border-[#27272A] text-[#52525B] hover:text-white'
          }`}
          title="화면 소자 보호(자동 절전/감광) 설정"
        >
          <Moon className="w-3.5 h-3.5" />
        </button>

        {/* 전체화면 토글 */}
        <button
          onClick={onToggleFullscreen}
          className="p-1.5 border border-[#27272A] bg-[#0C0C0E] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46] transition-colors"
          title={isFullscreen ? '전체화면 종료' : '전체화면 모드'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>

        {/* 우측 사이드바 접기/펴기 */}
        <button
          onClick={onToggleSidebar}
          className="p-1.5 border border-[#27272A] bg-[#0C0C0E] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46] transition-colors"
          title={isSidebarOpen ? '사이드바 접기' : '사이드바 열기'}
        >
          {isSidebarOpen ? (
            <PanelRightClose className="w-3.5 h-3.5" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5" />
          )}
        </button>

        {/* 로그아웃 */}
        <button
          onClick={onLogout}
          className="p-1.5 border border-[#27272A] bg-[#0C0C0E] text-[#71717A] hover:text-red-400 hover:border-red-900/50 transition-colors"
          title="로그아웃"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}