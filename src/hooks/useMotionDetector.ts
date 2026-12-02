'use client';

import { useState, useEffect, useRef } from 'react';
import type { ActivityStatus } from '@/types/study';

interface UseMotionDetectorOptions {
  stream: MediaStream | null;
  status: ActivityStatus;
  enabled: boolean;
  thresholdSeconds?: number; // 기본 3600초 (1시간)
  onInactiveTrigger: () => void;
}

export function useMotionDetector({
  stream,
  status,
  enabled,
  thresholdSeconds = 3600,
  onInactiveTrigger,
}: UseMotionDetectorOptions) {
  const [inactiveSeconds, setInactiveSeconds] = useState(0);
  const [isAlertTriggered, setIsAlertTriggered] = useState(false);

  const lastMotionTimeRef = useRef<number>(0);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const triggeredRef = useRef<boolean>(false);
  const onTriggerRef = useRef(onInactiveTrigger);

  useEffect(() => {
    onTriggerRef.current = onInactiveTrigger;
  }, [onInactiveTrigger]);

  // 움직임 수동 리셋 (경고 확인 버튼 클릭 시)
  const resetInactivity = () => {
    lastMotionTimeRef.current = Date.now();
    triggeredRef.current = false;
    setInactiveSeconds(0);
    setIsAlertTriggered(false);
  };

  useEffect(() => {
    lastMotionTimeRef.current = Date.now();

    // 휴식중, 오프라인이거나 스트림이 없으면 감지 일시 정지
    if (!enabled || !stream || status === 'resting' || status === 'offline') {
      triggeredRef.current = false;
      setInactiveSeconds(0);
      setIsAlertTriggered(false);
      return;
    }

    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    video.play().catch(() => {});

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const interval = setInterval(() => {
      if (!ctx || video.readyState < 2) return;

      ctx.drawImage(video, 0, 0, 64, 48);
      const currentFrame = ctx.getImageData(0, 0, 64, 48).data;

      if (prevFrameRef.current) {
        let diffPixels = 0;
        const prev = prevFrameRef.current;

        for (let i = 0; i < currentFrame.length; i += 4) {
          const diff =
            Math.abs(currentFrame[i] - prev[i]) +
            Math.abs(currentFrame[i + 1] - prev[i + 1]) +
            Math.abs(currentFrame[i + 2] - prev[i + 2]);
          if (diff > 45) diffPixels++;
        }

        if (diffPixels > 46) {
          lastMotionTimeRef.current = Date.now();
          if (triggeredRef.current) {
            triggeredRef.current = false;
            setIsAlertTriggered(false);
          }
        }
      }

      prevFrameRef.current = new Uint8ClampedArray(currentFrame);

      const elapsed = Math.floor((Date.now() - lastMotionTimeRef.current) / 1000);
      setInactiveSeconds(elapsed);

      if (elapsed >= thresholdSeconds && !triggeredRef.current) {
        triggeredRef.current = true;
        setIsAlertTriggered(true);

        try {
          const audioCtx = new AudioContext();
          const osc = audioCtx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 780;
          osc.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.5);
        } catch {
          // 오디오 권한 미허용 시 무시
        }

        onTriggerRef.current();
      }
    }, 2000);

    return () => {
      clearInterval(interval);
      video.srcObject = null;
    };
  }, [stream, status, enabled, thresholdSeconds]);

  return {
    inactiveSeconds,
    isAlertTriggered,
    resetInactivity,
  };
}