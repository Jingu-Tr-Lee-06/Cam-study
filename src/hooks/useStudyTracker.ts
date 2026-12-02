'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type {
  StudySubject,
  DailyPlanner,
  SubjectStudyLog,
} from '@/types/study';

export type TimerMode = 'stopwatch' | 'countdown';

export function useStudyTracker(userId: string | null) {
  const supabase = createClient();

  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [studyLogs, setStudyLogs] = useState<SubjectStudyLog[]>([]);
  const [allUsersLogs, setAllUsersLogs] = useState<SubjectStudyLog[]>([]);
  const [planners, setPlanners] = useState<DailyPlanner[]>([]);
  const [todayStr, setTodayStr] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');

  // 타이머 상태
  const [timerMode, setTimerMode] = useState<TimerMode>('stopwatch');
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedInSession, setElapsedInSession] = useState(0);
  const [countdownTarget, setCountdownTarget] = useState(50 * 60);
  const sessionStartRef = useRef<number | null>(null);
  const baseSecondsRef = useRef<number>(0);

  // 클라이언트 마운트 후 오늘 날짜 초기화 (Next.js prerender 오류 방지)
  useEffect(() => {
    const today = new Date().toLocaleDateString('en-CA');
    setTodayStr(today);
    setSelectedDate((prev) => prev || today);
  }, []);

  // 1. 과목, 오늘의 순공 기록, 전체 유저 순공 기록, 선택한 날짜 플래너 로드
  const fetchTrackerData = useCallback(async () => {
    if (!userId || !todayStr || !selectedDate) return;

    const [subRes, myLogRes, allLogRes, planRes] = await Promise.all([
      supabase
        .from('study_subjects')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true }),
      supabase
        .from('subject_study_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('study_date', todayStr),
      supabase
        .from('subject_study_logs')
        .select('*')
        .eq('study_date', todayStr),
      supabase
        .from('daily_planners')
        .select('*')
        .eq('user_id', userId)
        .eq('study_date', selectedDate)
        .order('created_at', { ascending: true }),
    ]);

    if (subRes.data) {
      const list = subRes.data as StudySubject[];
      setSubjects(list);
      if (list.length > 0) {
        setSelectedSubjectId((prev) =>
          prev && list.some((s) => s.id === prev) ? prev : list[0].id
        );
      }
    }
    if (myLogRes.data) setStudyLogs(myLogRes.data as SubjectStudyLog[]);
    if (allLogRes.data) setAllUsersLogs(allLogRes.data as SubjectStudyLog[]);
    if (planRes.data) setPlanners(planRes.data as DailyPlanner[]);
  }, [userId, selectedDate, todayStr, supabase]);

  useEffect(() => {
    fetchTrackerData();
  }, [fetchTrackerData]);

  // 전체 인원 순공 시간 실시간 구독
  useEffect(() => {
    if (!userId || !todayStr) return;
    const channel = supabase
      .channel(`study-logs-${todayStr}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'subject_study_logs',
          filter: `study_date=eq.${todayStr}`,
        },
        () => {
          supabase
            .from('subject_study_logs')
            .select('*')
            .eq('study_date', todayStr)
            .then(({ data }) => {
              if (data) setAllUsersLogs(data as SubjectStudyLog[]);
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, todayStr, supabase]);

  // 2. DB에 누적 초 저장 헬퍼
  const saveLogSeconds = useCallback(
    async (subjectId: string, newTotalSeconds: number, running: boolean) => {
      if (!userId || !todayStr) return;
      await supabase.from('subject_study_logs').upsert(
        {
          user_id: userId,
          subject_id: subjectId,
          study_date: todayStr,
          total_seconds: newTotalSeconds,
          is_running: running,
          last_started_at: running ? new Date().toISOString() : null,
        },
        { onConflict: 'user_id,subject_id,study_date' }
      );
    },
    [userId, todayStr, supabase]
  );

  // 3. 타이머 시작
  const startTimer = async () => {
    if (!userId || !selectedSubjectId || isRunning) return;

    const existing = studyLogs.find((l) => l.subject_id === selectedSubjectId);
    baseSecondsRef.current = existing ? existing.total_seconds : 0;
    sessionStartRef.current = Date.now();
    setElapsedInSession(0);
    setIsRunning(true);

    await saveLogSeconds(selectedSubjectId, baseSecondsRef.current, true);
  };

  // 4. 타이머 일시정지 및 DB 확정 저장
  const pauseTimer = useCallback(async () => {
    if (!isRunning || !selectedSubjectId || !sessionStartRef.current) return;

    const delta = Math.floor((Date.now() - sessionStartRef.current) / 1000);
    const finalTotal = baseSecondsRef.current + delta;

    setIsRunning(false);
    sessionStartRef.current = null;
    setElapsedInSession(0);

    setStudyLogs((prev) => {
      const idx = prev.findIndex((l) => l.subject_id === selectedSubjectId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], total_seconds: finalTotal, is_running: false };
        return copy;
      }
      return [
        ...prev,
        {
          id: crypto.randomUUID(),
          user_id: userId!,
          subject_id: selectedSubjectId,
          study_date: todayStr,
          total_seconds: finalTotal,
          is_running: false,
          last_started_at: null,
        },
      ];
    });

    await saveLogSeconds(selectedSubjectId, finalTotal, false);
  }, [isRunning, selectedSubjectId, userId, todayStr, saveLogSeconds]);

  // 5. 1초 간격 틱 + 30초마다 자동 백업 저장
  useEffect(() => {
    if (!isRunning || !selectedSubjectId) return;

    const interval = setInterval(() => {
      if (!sessionStartRef.current) return;
      const delta = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      setElapsedInSession(delta);

      if (timerMode === 'countdown' && delta >= countdownTarget) {
        pauseTimer();
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          osc.frequency.value = 880;
          osc.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.4);
        } catch {
          // 오디오 권한 제한 무시
        }
      }

      if (delta > 0 && delta % 30 === 0) {
        saveLogSeconds(selectedSubjectId, baseSecondsRef.current + delta, true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    isRunning,
    selectedSubjectId,
    timerMode,
    countdownTarget,
    pauseTimer,
    saveLogSeconds,
  ]);

  // 6. 과목 추가
  const addSubject = async (name: string) => {
    if (!userId || !name.trim()) return;
    const { data, error } = await supabase
      .from('study_subjects')
      .insert({
        user_id: userId,
        name: name.trim(),
        sort_order: subjects.length + 1,
      })
      .select()
      .single();

    if (!error && data) {
      setSubjects((prev) => [...prev, data as StudySubject]);
      setSelectedSubjectId(data.id);
    }
  };

  // 7. 플래너 CRUD
  const addPlannerTask = async (taskTitle: string, targetMinutes = 60) => {
    if (!userId || !taskTitle.trim() || !selectedDate) return;
    const { data, error } = await supabase
      .from('daily_planners')
      .insert({
        user_id: userId,
        subject_id: selectedSubjectId,
        study_date: selectedDate,
        task_title: taskTitle.trim(),
        target_minutes: targetMinutes,
      })
      .select()
      .single();

    if (!error && data) {
      setPlanners((prev) => [...prev, data as DailyPlanner]);
    }
  };

  const togglePlannerTask = async (task: DailyPlanner) => {
    const nextCompleted = !task.is_completed;
    setPlanners((prev) =>
      prev.map((p) =>
        p.id === task.id ? { ...p, is_completed: nextCompleted } : p
      )
    );
    await supabase
      .from('daily_planners')
      .update({ is_completed: nextCompleted })
      .eq('id', task.id);
  };

  const deletePlannerTask = async (taskId: string) => {
    setPlanners((prev) => prev.filter((p) => p.id !== taskId));
    await supabase.from('daily_planners').delete().eq('id', taskId);
  };

  const myTodayTotalSeconds =
    studyLogs.reduce((acc, log) => acc + log.total_seconds, 0) +
    (isRunning ? elapsedInSession : 0);

  const getUserTodaySeconds = (targetUserId: string) => {
    if (targetUserId === userId) return myTodayTotalSeconds;
    return allUsersLogs
      .filter((l) => l.user_id === targetUserId)
      .reduce((acc, l) => acc + l.total_seconds, 0);
  };

  return {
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
  };
}