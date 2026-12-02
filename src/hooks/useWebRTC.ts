'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 320 },
  height: { ideal: 240 },
  frameRate: { ideal: 15, max: 20 },
};

export interface RemotePeerStream {
  userId: string;
  stream: MediaStream;
}

export function useWebRTC(
  channelKey: string | null,
  myUserId: string | null,
  allowAudio: boolean = true
) {
  const supabase = createClient();

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerStream[]>([]);
  const [isCamOn, setIsCamOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const remoteStreamsRef = useRef(new Map<string, MediaStream>());
  const pendingIceRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // 1. 로컬 카메라/마이크 초기화
  useEffect(() => {
    let active = true;

    async function initMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: VIDEO_CONSTRAINTS,
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        stream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });

        localStreamRef.current = stream;
        setLocalStream(stream);
        setMediaError(null);

        // 뒤늦게 카메라가 준비된 경우 현재 연결된 피어들의 비디오 트랙에 즉시 주입
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          peersRef.current.forEach((pc) => {
            const videoTransceiver = pc
              .getTransceivers()
              .find((t) => t.receiver.track?.kind === 'video');
            videoTransceiver?.sender.replaceTrack(videoTrack);
          });
        }
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: true,
          });
          if (!active) {
            audioOnly.getTracks().forEach((t) => t.stop());
            return;
          }
          audioOnly.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          setIsCamOn(false);
          setMediaError('카메라가 다른 창에서 사용 중입니다 (상대방 화면 수신은 가능)');
        } catch {
          if (active) {
            setIsCamOn(false);
            setMediaError('카메라/마이크 장치 없이 관전 모드로 연결되었습니다.');
          }
        }
      }
    }

    initMedia();

    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // 2. 특정 상대방과의 RTCPeerConnection 생성 헬퍼
  const createPeerConnection = useCallback(
    (targetUserId: string) => {
      const existing = peersRef.current.get(targetUserId);
      if (existing) existing.close();

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const baseStream = localStreamRef.current;

      const activeVideoTrack =
        screenStreamRef.current?.getVideoTracks()[0] ||
        baseStream?.getVideoTracks()[0];

      if (activeVideoTrack && baseStream) {
        pc.addTrack(activeVideoTrack, baseStream);
      } else {
        pc.addTransceiver('video', { direction: 'sendrecv' });
      }

      if (allowAudio && baseStream && baseStream.getAudioTracks().length > 0) {
        baseStream.getAudioTracks().forEach((track) => {
          pc.addTrack(track, baseStream);
        });
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && channelRef.current && myUserId) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'webrtc-signal',
            payload: {
              from: myUserId,
              to: targetUserId,
              type: 'ice',
              candidate: event.candidate,
            },
          });
        }
      };

      pc.ontrack = (event) => {
        let remoteStream = remoteStreamsRef.current.get(targetUserId);
        if (!remoteStream) {
          remoteStream = new MediaStream();
          remoteStreamsRef.current.set(targetUserId, remoteStream);
        }
        if (!remoteStream.getTracks().some((t) => t.id === event.track.id)) {
          remoteStream.addTrack(event.track);
        }

        // 같은 MediaStream 인스턴스를 유지하면서 배열 참조만 갱신해 영상 끊김 방지
        setRemotePeers((prev) => {
          const filtered = prev.filter((p) => p.userId !== targetUserId);
          return [...filtered, { userId: targetUserId, stream: remoteStream! }];
        });
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          pc.close();
          peersRef.current.delete(targetUserId);
          remoteStreamsRef.current.delete(targetUserId);
          pendingIceRef.current.delete(targetUserId);
          setRemotePeers((prev) => prev.filter((p) => p.userId !== targetUserId));
        }
      };

      peersRef.current.set(targetUserId, pc);
      return pc;
    },
    [myUserId, allowAudio]
  );

  // 3. Supabase Realtime Broadcast 시그널링 채널 연결
  useEffect(() => {
    if (!channelKey || !myUserId) return;

    const channel = supabase.channel(`webrtc-${channelKey}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    const flushPendingIce = async (userId: string, pc: RTCPeerConnection) => {
      const queue = pendingIceRef.current.get(userId) || [];
      pendingIceRef.current.delete(userId);
      for (const cand of queue) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
    };

    channel
      .on('broadcast', { event: 'webrtc-signal' }, async ({ payload }) => {
        const { from, to, type, sdp, candidate } = payload;
        if (to && to !== myUserId) return;
        if (from === myUserId) return;

        if (type === 'join') {
          // 이미 정상 연결 중인 피어면 기존 연결을 깨지 않음
          const existing = peersRef.current.get(from);
          if (
            existing &&
            (existing.connectionState === 'connected' ||
              existing.connectionState === 'connecting')
          ) {
            return;
          }

          const pc = createPeerConnection(from);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          channel.send({
            type: 'broadcast',
            event: 'webrtc-signal',
            payload: { from: myUserId, to: from, type: 'offer', sdp: offer },
          });
        } else if (type === 'offer') {
          const pc = createPeerConnection(from);
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await flushPendingIce(from, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          channel.send({
            type: 'broadcast',
            event: 'webrtc-signal',
            payload: { from: myUserId, to: from, type: 'answer', sdp: answer },
          });
        } else if (type === 'answer') {
          const pc = peersRef.current.get(from);
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            await flushPendingIce(from, pc);
          }
        } else if (type === 'ice' && candidate) {
          const pc = peersRef.current.get(from);
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          } else {
            const q = pendingIceRef.current.get(from) || [];
            q.push(candidate);
            pendingIceRef.current.set(from, q);
          }
        } else if (type === 'leave') {
          const pc = peersRef.current.get(from);
          if (pc) pc.close();
          peersRef.current.delete(from);
          remoteStreamsRef.current.delete(from);
          pendingIceRef.current.delete(from);
          setRemotePeers((prev) => prev.filter((p) => p.userId !== from));
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'webrtc-signal',
            payload: { from: myUserId, type: 'join' },
          });
        }
      });

    const peersMap = peersRef.current;
    const streamsMap = remoteStreamsRef.current;
    const iceMap = pendingIceRef.current;

    return () => {
      channel.send({
        type: 'broadcast',
        event: 'webrtc-signal',
        payload: { from: myUserId, type: 'leave' },
      });
      peersMap.forEach((pc) => pc.close());
      peersMap.clear();
      streamsMap.clear();
      iceMap.clear();
      setRemotePeers([]);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [channelKey, myUserId, createPeerConnection, supabase]);

  // 4. 카메라 ON / OFF 토글 (하드웨어 LED 소등 포함)
  const toggleCam = async () => {
    const currentStream = localStreamRef.current || new MediaStream();
    localStreamRef.current = currentStream;

    if (isCamOn) {
      currentStream.getVideoTracks().forEach((track) => {
        track.stop();
        currentStream.removeTrack(track);
      });

      if (!isScreenSharing) {
        peersRef.current.forEach((pc) => {
          const videoTransceiver = pc
            .getTransceivers()
            .find((t) => t.receiver.track?.kind === 'video');
          videoTransceiver?.sender.replaceTrack(null);
        });
      }

      setLocalStream(new MediaStream(currentStream.getTracks()));
      setIsCamOn(false);
      return;
    }

    try {
      const camOnly = await navigator.mediaDevices.getUserMedia({
        video: VIDEO_CONSTRAINTS,
        audio: false,
      });
      const newVideoTrack = camOnly.getVideoTracks()[0];
      if (!newVideoTrack) return;

      currentStream.addTrack(newVideoTrack);

      if (!isScreenSharing) {
        peersRef.current.forEach((pc) => {
          const videoTransceiver = pc
            .getTransceivers()
            .find((t) => t.receiver.track?.kind === 'video');
          videoTransceiver?.sender.replaceTrack(newVideoTrack);
        });
      }

      setLocalStream(new MediaStream(currentStream.getTracks()));
      setIsCamOn(true);
      setMediaError(null);
    } catch {
      setMediaError('카메라가 다른 창에서 사용 중이거나 권한이 없습니다.');
    }
  };

  // 5. 마이크 음소거 ON / OFF 토글
  const toggleMic = () => {
    if (!localStreamRef.current) return;
    const next = !isMicOn;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setIsMicOn(next);
  };

  // 6. 화면 공유 전환
  const toggleScreenShare = async () => {
    const currentStream = localStreamRef.current || new MediaStream();
    localStreamRef.current = currentStream;

    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;

      const camTrack = isCamOn
        ? currentStream.getVideoTracks()[0] || null
        : null;

      peersRef.current.forEach((pc) => {
        const videoTransceiver = pc
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video');
        videoTransceiver?.sender.replaceTrack(camTrack);
      });
      setIsScreenSharing(false);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15 } },
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;

      peersRef.current.forEach((pc) => {
        const videoTransceiver = pc
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video');
        videoTransceiver?.sender.replaceTrack(screenTrack);
      });

      screenTrack.onended = () => {
        screenStreamRef.current = null;
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        peersRef.current.forEach((pc) => {
          const videoTransceiver = pc
            .getTransceivers()
            .find((t) => t.receiver.track?.kind === 'video');
          videoTransceiver?.sender.replaceTrack(camTrack);
        });
        setIsScreenSharing(false);
      };

      setIsScreenSharing(true);
    } catch {
      // 화면 공유 취소 무시
    }
  };

  return {
    localStream,
    screenStream: screenStreamRef.current,
    remotePeers,
    isCamOn,
    isMicOn,
    isScreenSharing,
    mediaError,
    toggleCam,
    toggleMic,
    toggleScreenShare,
  };
}