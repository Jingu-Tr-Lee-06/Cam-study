'use client';

import { useState, useEffect, useCallback } from 'react';

export interface BurnInSettings {
  enabled: boolean;
  idleSeconds: number; // 기본 10초
  brightness: number; // 0.4 ~ 1.0 (기본 0.65)
}

const STORAGE_KEY = 'camstudy_burnin_settings';

const DEFAULT_SETTINGS: BurnInSettings = {
  enabled: true,
  idleSeconds: 10,
  brightness: 0.65,
};

export function useBurnInGuard() {
  const [settings, setSettings] = useState<BurnInSettings>(DEFAULT_SETTINGS);
  const [isDimmed, setIsDimmed] = useState(false);

  // 저장된 설정 불러오기
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSettings({
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
          idleSeconds:
            typeof parsed.idleSeconds === 'number' ? parsed.idleSeconds : 10,
          brightness:
            typeof parsed.brightness === 'number' ? parsed.brightness : 0.65,
        });
      }
    } catch {
      // 파싱 실패 시 기본값 유지
    }
  }, []);

  const updateSettings = useCallback((next: BurnInSettings) => {
    setSettings(next);
    if (!next.enabled) {
      setIsDimmed(false);
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 스토리지 제한 무시
    }
  }, []);

  // 마우스/키보드/터치 유휴 시간 감지
  useEffect(() => {
    if (!settings.enabled) {
      setIsDimmed(false);
      return;
    }

    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      setIsDimmed(false);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsDimmed(true);
      }, settings.idleSeconds * 1000);
    };

    resetTimer();

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'wheel',
    ];

    events.forEach((ev) =>
      window.addEventListener(ev, resetTimer, { passive: true })
    );

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [settings.enabled, settings.idleSeconds]);

  return {
    burnInSettings: settings,
    updateBurnInSettings: updateSettings,
    isDimmed,
  };
}