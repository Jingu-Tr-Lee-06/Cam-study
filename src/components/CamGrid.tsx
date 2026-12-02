'use client';

import { useEffect, useRef } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import type { Profile, RoomMember, ActivityStatus } from '@/types/study';
import type { RemotePeerStream } from '@/hooks/useWebRTC';
import type { ViewMode } from '@/components/HeaderBar';

interface CamGridProps {
  viewMode: ViewMode;
  myProfile: Profile | null;
  roomMembers: RoomMember[];
  publicProfiles: Profile[];
  localStream: MediaStream | null;
  remotePeers: RemotePeerStream[];
  isCamOn: boolean;
  isMicOn: boolean;
  isScreenSharing: boolean;
  mediaError: string | null;
  onToggleCam: () => void;
  onToggleMic: () => void;
  onToggleScreenShare: () => void;
  onTogglePublicCam: () => void;
  getUserTodaySeconds: (userId: string) => number;
  isAlertTriggered: boolean;
  onResetInactivity: () => void;
}

function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s
  ).padStart(2, '0')}`;
}

const STATUS_META: Record<ActivityStatus, { label: string; dot: string }> = {
  online: { label: '공부중', dot: 'bg-emerald-400' },
  resting: { label: '휴식중', dot: 'bg-amber-400' },
  developing: { label: '개발중', dot: 'bg-sky-400' },
  offline: { label: '오프라인', dot: 'bg-zinc-600' },
};

function VideoTile({
  stream,
  nickname,
  status,
  todaySeconds,
  isSelf,
  isCamEnabled,
  roleLabel,
}: {
  stream: MediaStream | null;
  nickname: string;
  status: ActivityStatus;
  todaySeconds: number;
  isSelf?: boolean;
  isCamEnabled?: boolean;
  roleLabel?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !stream) return;

    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    videoEl.play().catch(() => {});
  }, [stream]);

  const meta = STATUS_META[status] || STATUS_META.offline;
  const videoTracks = stream ? stream.getVideoTracks() : [];
  const hasActiveVideo =
    videoTracks.length > 0 && videoTracks.some((t) => t.readyState === 'live');
  const showVideo = isSelf
    ? Boolean(stream) && Boolean(isCamEnabled)
    : hasActiveVideo;

  return (
    <div className="relative bg-[#0C0C0E] border border-[#222226] overflow-hidden flex items-center justify-center min-h-[160px]">
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className={`w-full h-full object-cover ${isSelf ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-[#52525B] gap-1.5">
          <VideoOff className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-mono">
            {stream ? 'CAM OFF' : 'NO SIGNAL'}
          </span>
        </div>
      )}

      {/* 좌측 상단: 닉네임 + 상태 점 */}
      <div className="absolute top-2 left-2 bg-[#09090B]/85 border border-[#27272A] px-2 py-0.5 flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
        <span className="text-[11px] text-white font-medium">
          {nickname}
          {isSelf ? ' (나)' : ''}
        </span>
        {roleLabel && (
          <span className="text-[10px] font-mono text-[#71717A] border-l border-[#27272A] pl-1.5">
            {roleLabel}
          </span>
        )}
      </div>

      {/* 우측 상단: 상태 텍스트 */}
      <div className="absolute top-2 right-2 bg-[#09090B]/85 border border-[#27272A] px-1.5 py-0.5 text-[10px] text-[#A1A1AA]">
        {meta.label}
      </div>

      {/* 우측 하단: 오늘 누적 순공 시간 */}
      <div className="absolute bottom-2 right-2 bg-[#09090B]/90 border border-[#27272A] px-2 py-0.5 font-mono text-[11px] text-white">
        {formatDuration(todaySeconds)}
      </div>
    </div>
  );
}

export function CamGrid({
  viewMode,
  myProfile,
  roomMembers,
  publicProfiles,
  localStream,
  remotePeers,
  isCamOn,
  isMicOn,
  isScreenSharing,
  mediaError,
  onToggleCam,
  onToggleMic,
  onToggleScreenShare,
  onTogglePublicCam,
  getUserTodaySeconds,
  isAlertTriggered,
  onResetInactivity,
}: CamGridProps) {
  // 표시할 참여자 목록 구성 (그룹 뷰 vs 전체 공개 인원 뷰)
  const tiles =
    viewMode === 'group'
      ? roomMembers.map((m) => ({
          userId: m.user_id,
          nickname: m.profile?.nickname || '수험생',
          status: m.profile?.activity_status || ('offline' as ActivityStatus),
          roleLabel: m.role === 'leader' ? '방장' : undefined,
        }))
      : [...publicProfiles]
          .sort(
            (a, b) => getUserTodaySeconds(b.id) - getUserTodaySeconds(a.id)
          )
          .map((p, idx) => ({
            userId: p.id,
            nickname: p.nickname,
            status: p.activity_status,
            roleLabel: `#${idx + 1}`,
          }));

  // 내 타일이 목록에 없으면 맨 앞에 추가
  if (myProfile && !tiles.some((t) => t.userId === myProfile.id)) {
    tiles.unshift({
      userId: myProfile.id,
      nickname: myProfile.nickname,
      status: myProfile.activity_status,
      roleLabel: viewMode === 'public' ? '비공개중' : undefined,
    });
  }

  // P2P 연결된 상대방이 멤버 목록 갱신 전이라도 즉시 화면에 표시되도록 보강
  remotePeers.forEach((peer) => {
    if (!tiles.some((t) => t.userId === peer.userId)) {
      const pub = publicProfiles.find((p) => p.id === peer.userId);
      tiles.push({
        userId: peer.userId,
        nickname: pub?.nickname || '스터디원',
        status: pub?.activity_status || 'online',
        roleLabel: undefined,
      });
    }
  });

  // 타일 수에 따른 반응형 그리드 열 수 결정
  const gridColsClass =
    tiles.length <= 1
      ? 'grid-cols-1'
      : tiles.length <= 2
      ? 'grid-cols-1 md:grid-cols-2'
      : tiles.length <= 4
      ? 'grid-cols-2'
      : 'grid-cols-2 lg:grid-cols-3';

  return (
    <section className="flex-1 h-full min-h-0 bg-[#09090B] flex flex-col overflow-hidden relative">
      {/* 1시간 무움직임 경고 배너 */}
      {isAlertTriggered && (
        <div className="bg-red-950/90 border-b border-red-800 px-4 py-2.5 flex items-center justify-between gap-3 z-20 shrink-0">
          <div className="flex items-center gap-2 text-[12px] text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              <strong>1시간 동안 움직임이 감지되지 않았습니다!</strong>{' '}
              등록된 연락처와 스터디 채팅방에 알림이 전송되었습니다.
            </span>
          </div>
          <button
            onClick={onResetInactivity}
            className="px-3 py-1 bg-white text-[#09090B] text-[11px] font-medium shrink-0 hover:bg-[#E4E4E7]"
          >
            공부 재개 확인
          </button>
        </div>
      )}

      {/* 미디어 권한 안내 배너 */}
      {mediaError && (
        <div className="bg-[#121215] border-b border-[#27272A] px-4 py-2 text-[11px] text-[#A1A1AA] shrink-0">
          {mediaError} (타이머 · 플래너 · 채팅은 정상 작동합니다)
        </div>
      )}

      {/* 상단 뷰 정보 바 */}
      <div className="h-8 border-b border-[#222226] px-3 flex items-center justify-between text-[11px] text-[#71717A] shrink-0">
        <span>
          {viewMode === 'group'
            ? `스터디그룹 참여 인원 (${tiles.length}명)`
            : `전체 공개 캠 순공 현황 (${tiles.length}명)`}
        </span>
        <span className="font-mono">P2P WEBRTC · 0 COST</span>
      </div>

      {/* 중앙 캠 그리드 (무스크롤 뷰포트 맞춤) */}
      <div className={`flex-1 min-h-0 p-2 grid ${gridColsClass} gap-2 overflow-y-auto`}>
        {tiles.map((tile) => {
          const isSelf = tile.userId === myProfile?.id;
          const peerStream = isSelf
            ? localStream
            : remotePeers.find((p) => p.userId === tile.userId)?.stream || null;

          return (
            <VideoTile
              key={tile.userId}
              stream={peerStream}
              nickname={tile.nickname}
              status={tile.status}
              todaySeconds={getUserTodaySeconds(tile.userId)}
              isSelf={isSelf}
              isCamEnabled={isCamOn}
              roleLabel={tile.roleLabel}
            />
          );
        })}
      </div>

      {/* 하단 미디어 컨트롤 바 (태블릿/모바일 하단 네비게이션 바 회피) */}
      <div className="min-h-12 pb-safe border-t border-[#222226] bg-[#0C0C0E] px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onToggleCam}
            className={`px-2.5 py-1.5 text-[11px] border flex items-center gap-1.5 transition-colors shrink-0 ${
              isCamOn
                ? 'border-[#27272A] bg-[#09090B] text-white hover:border-[#52525B]'
                : 'border-red-900/70 bg-red-950/30 text-red-400'
            }`}
          >
            {isCamOn ? (
              <Video className="w-3.5 h-3.5" />
            ) : (
              <VideoOff className="w-3.5 h-3.5" />
            )}
            <span>{isCamOn ? '카메라 ON' : '카메라 OFF'}</span>
          </button>

          <button
            onClick={onToggleMic}
            className={`px-2.5 py-1.5 text-[11px] border flex items-center gap-1.5 transition-colors shrink-0 ${
              isMicOn
                ? 'border-white bg-white text-[#09090B] font-medium'
                : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-white'
            }`}
          >
            {isMicOn ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            <span>{isMicOn ? '마이크 ON' : '음소거'}</span>
          </button>

          <button
            onClick={onToggleScreenShare}
            className={`px-2.5 py-1.5 text-[11px] border flex items-center gap-1.5 transition-colors shrink-0 ${
              isScreenSharing
                ? 'border-sky-400 bg-sky-950/40 text-sky-300'
                : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-white'
            }`}
          >
            <MonitorUp className="w-3.5 h-3.5" />
            <span>{isScreenSharing ? '공유 중지' : '화면 공유'}</span>
          </button>
        </div>

        {/* 내 캠 전체 공개 허용 토글 */}
        {myProfile && (
          <button
            onClick={onTogglePublicCam}
            className={`px-2.5 py-1.5 text-[11px] border flex items-center gap-1.5 transition-colors shrink-0 ${
              myProfile.is_public_cam
                ? 'border-[#27272A] bg-[#09090B] text-[#E4E4E7] hover:border-white'
                : 'border-[#27272A] bg-[#09090B] text-[#71717A]'
            }`}
            title="켜두면 전체 공개 인원 탭에도 내 캠과 순공 시간이 공유됩니다"
          >
            {myProfile.is_public_cam ? (
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>
              {myProfile.is_public_cam ? '전체 공개중' : '그룹만 공개'}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}