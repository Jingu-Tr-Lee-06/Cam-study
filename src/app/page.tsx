'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useStudyGroups } from '@/hooks/useStudyGroups';
import { useStudyTracker } from '@/hooks/useStudyTracker';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useMotionDetector } from '@/hooks/useMotionDetector';
import { useRoomChat } from '@/hooks/useRoomChat';
import { useBurnInGuard } from '@/hooks/useBurnInGuard';
import { HeaderBar, type ViewMode } from '@/components/HeaderBar';
import { CamGrid } from '@/components/CamGrid';
import { StudySidebar } from '@/components/StudySidebar';
import {
  CreateGroupModal,
  JoinGroupModal,
  SmsGatewayModal,
  NotionPublishModal,
  BurnInSettingsModal,
} from '@/components/Modals';

function formatSummaryDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return `${h}시간 ${m}분`;
}

export default function StudyRoomPage() {
  const router = useRouter();
  const supabase = createClient();

  const [viewMode, setViewMode] = useState<ViewMode>('group');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 모달 상태
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [smsModalOpen, setSmsModalOpen] = useState(false);
  const [notionModalOpen, setNotionModalOpen] = useState(false);
  const [burnInModalOpen, setBurnInModalOpen] = useState(false);

  // 소자 보호(번인 방지) 훅
  const { burnInSettings, updateBurnInSettings, isDimmed } = useBurnInGuard();

  // 1. 그룹 · 출석 · 프로필 훅
  const {
    userId,
    myProfile,
    myRooms,
    allRooms,
    activeRoom,
    activeRoomId,
    setActiveRoomId,
    roomMembers,
    attendanceLogs,
    publicProfiles,
    loading,
    createRoom,
    joinRoomWithPassword,
    checkInToday,
    updateMyStatus,
    togglePublicCam,
    refreshGroups,
  } = useStudyGroups();

  // 2. 타이머 · 플래너 · 순공 기록 훅
  const {
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    studyLogs,
    planners,
    selectedDate,
    setSelectedDate,
    timerMode,
    setTimerMode,
    isRunning,
    elapsedInSession,
    countdownTarget,
    setCountdownTarget,
    myTodayTotalSeconds,
    getUserTodaySeconds,
    startTimer,
    pauseTimer,
    addSubject,
    addPlannerTask,
    togglePlannerTask,
    deletePlannerTask,
  } = useStudyTracker(userId);

  // 3. P2P WebRTC 화상·음성·화면공유 훅 (스터디그룹 뷰일 때만 오디오 트랙 송출)
  const webrtcChannelKey =
    viewMode === 'public' ? 'public-lobby' : activeRoomId;

  const {
    localStream,
    remotePeers,
    isCamOn,
    isMicOn,
    isScreenSharing,
    mediaError,
    toggleCam,
    toggleMic,
    toggleScreenShare,
  } = useWebRTC(webrtcChannelKey, userId, viewMode === 'group');

  // 4. 그룹 실시간 채팅 훅
  const { messages, sendMessage } = useRoomChat(
    activeRoomId,
    userId,
    myProfile?.nickname || '수험생'
  );

  // 5. 1시간 무움직임 감지 -> 채팅방 경고 + 스마트폰 SMS 게이트웨이 호출
  const handleInactiveAlert = useCallback(async () => {
    if (activeRoomId && myProfile) {
      await sendMessage(
        `[무움직임 경고] ${myProfile.nickname}님이 1시간 동안 움직임이 감지되지 않았습니다!`,
        'system'
      );
    }
    await fetch('/api/alert/inactive', { method: 'POST' }).catch(() => {});
  }, [activeRoomId, myProfile, sendMessage]);

  const { inactiveSeconds, isAlertTriggered, resetInactivity } =
    useMotionDetector({
      stream: localStream,
      status: myProfile?.activity_status || 'online',
      enabled: Boolean(myProfile?.sms_alert_enabled),
      thresholdSeconds: 3600,
      onInactiveTrigger: handleInactiveAlert,
    });

  // 전체화면 상태 동기화
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // 브라우저 권한 제한 무시
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const subjectBreakdown = subjects
    .map((sub) => {
      const base =
        studyLogs.find((l) => l.subject_id === sub.id)?.total_seconds || 0;
      const runningExtra =
        isRunning && selectedSubjectId === sub.id ? elapsedInSession : 0;
      const total = base + runningExtra;
      return {
        name: sub.name,
        total,
        durationText: formatSummaryDuration(total),
      };
    })
    .filter((s) => s.total > 0)
    .map(({ name, durationText }) => ({ name, durationText }));

  const completedTasks = planners
    .filter((p) => p.is_completed)
    .map((p) => p.task_title);

  if (loading) {
    return (
      <div className="h-dvh w-screen bg-[#09090B] flex items-center justify-center text-[12px] font-mono text-[#71717A]">
        LOADING CAM.STUDY...
      </div>
    );
  }

  return (
    <main
      style={{
        filter: isDimmed ? `brightness(${burnInSettings.brightness})` : 'none',
      }}
      className={`burn-in-container h-dvh w-screen bg-[#09090B] text-[#E4E4E7] flex flex-col overflow-hidden ${
        isDimmed ? 'burn-in-dim' : ''
      }`}
    >
      {/* 상단 고정 헤더 바 */}
      <HeaderBar
        myRooms={myRooms}
        activeRoomId={activeRoomId}
        viewMode={viewMode}
        onSelectRoom={(roomId) => {
          setViewMode('group');
          setActiveRoomId(roomId);
        }}
        onSelectPublicView={() => setViewMode('public')}
        onOpenCreateModal={() => setCreateModalOpen(true)}
        onOpenJoinModal={() => setJoinModalOpen(true)}
        myStatus={myProfile?.activity_status || 'online'}
        onChangeStatus={updateMyStatus}
        inactiveSeconds={inactiveSeconds}
        onOpenSmsModal={() => setSmsModalOpen(true)}
        onOpenNotionModal={() => setNotionModalOpen(true)}
        onOpenBurnInModal={() => setBurnInModalOpen(true)}
        burnInEnabled={burnInSettings.enabled}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onLogout={handleLogout}
      />

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <CamGrid
          viewMode={viewMode}
          myProfile={myProfile}
          roomMembers={roomMembers}
          publicProfiles={publicProfiles}
          localStream={localStream}
          remotePeers={remotePeers}
          isCamOn={isCamOn}
          isMicOn={isMicOn}
          isScreenSharing={isScreenSharing}
          mediaError={mediaError}
          onToggleCam={toggleCam}
          onToggleMic={toggleMic}
          onToggleScreenShare={toggleScreenShare}
          onTogglePublicCam={togglePublicCam}
          getUserTodaySeconds={getUserTodaySeconds}
          isAlertTriggered={isAlertTriggered}
          onResetInactivity={resetInactivity}
        />

        <StudySidebar
          isOpen={isSidebarOpen}
          subjects={subjects}
          selectedSubjectId={selectedSubjectId}
          onSelectSubject={setSelectedSubjectId}
          onAddSubject={addSubject}
          studyLogs={studyLogs}
          timerMode={timerMode}
          onChangeTimerMode={setTimerMode}
          isRunning={isRunning}
          elapsedInSession={elapsedInSession}
          countdownTarget={countdownTarget}
          onChangeCountdownTarget={setCountdownTarget}
          myTodayTotalSeconds={myTodayTotalSeconds}
          onStartTimer={startTimer}
          onPauseTimer={pauseTimer}
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          planners={planners}
          onAddPlanner={addPlannerTask}
          onTogglePlanner={togglePlannerTask}
          onDeletePlanner={deletePlannerTask}
          activeRoom={activeRoom}
          myUserId={userId}
          roomMembers={roomMembers}
          attendanceLogs={attendanceLogs}
          onCheckIn={checkInToday}
          messages={messages}
          onSendMessage={(content) => sendMessage(content, 'user')}
        />
      </div>

      {/* 모달 5종 */}
      <CreateGroupModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={createRoom}
      />

      <JoinGroupModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        allRooms={allRooms}
        myRooms={myRooms}
        onJoin={joinRoomWithPassword}
      />

      <SmsGatewayModal
        isOpen={smsModalOpen}
        onClose={() => setSmsModalOpen(false)}
        myProfile={myProfile}
        onSaved={refreshGroups}
      />

      <NotionPublishModal
        isOpen={notionModalOpen}
        onClose={() => setNotionModalOpen(false)}
        studyDate={selectedDate}
        totalStudyText={formatSummaryDuration(myTodayTotalSeconds)}
        subjectBreakdown={subjectBreakdown}
        completedTasks={completedTasks}
      />

      <BurnInSettingsModal
        isOpen={burnInModalOpen}
        onClose={() => setBurnInModalOpen(false)}
        settings={burnInSettings}
        onSave={updateBurnInSettings}
      />
    </main>
  );
}