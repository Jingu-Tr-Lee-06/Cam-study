'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type {
  Profile,
  StudyRoom,
  RoomMember,
  AttendanceLog,
  ActivityStatus,
} from '@/types/study';

export function useStudyGroups() {
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<Profile | null>(null);
  const [myRooms, setMyRooms] = useState<StudyRoom[]>([]);
  const [allRooms, setAllRooms] = useState<StudyRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomMembers, setRoomMembers] = useState<RoomMember[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [publicProfiles, setPublicProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const activeRoom = myRooms.find((r) => r.id === activeRoomId) || null;

  // 1. 내 프로필, 가입된 그룹 목록, 전체 그룹 목록, 전체 공개 유저 초기 로드
  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const [profileRes, memberRes, roomsRes, publicRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase
        .from('room_members')
        .select('room_id, role, study_rooms(*)')
        .eq('user_id', user.id),
      supabase
        .from('study_rooms')
        .select('id, title, owner_id, target_checkin_time, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('*')
        .eq('is_public_cam', true)
        .order('updated_at', { ascending: false }),
    ]);

    if (profileRes.data) setMyProfile(profileRes.data as Profile);

    if (memberRes.data) {
      const joined = memberRes.data
        .map((m) => m.study_rooms as unknown as StudyRoom)
        .filter(Boolean);
      setMyRooms(joined);
      if (joined.length > 0) {
        setActiveRoomId((prev) =>
          prev && joined.some((r) => r.id === prev) ? prev : joined[0].id
        );
      }
    }

    if (roomsRes.data) setAllRooms(roomsRes.data as StudyRoom[]);
    if (publicRes.data) setPublicProfiles(publicRes.data as Profile[]);

    setLoading(false);
  }, [supabase]);

  // 2. 현재 선택된 그룹의 멤버 & 오늘 출석부 조회
  const fetchRoomDetails = useCallback(
    async (roomId: string) => {
      const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD (KST 로컬)

      const [membersRes, attendanceRes] = await Promise.all([
        supabase
          .from('room_members')
          .select('*, profile:profiles(*)')
          .eq('room_id', roomId),
        supabase
          .from('attendance_logs')
          .select('*, profile:profiles(*)')
          .eq('room_id', roomId)
          .eq('study_date', today)
          .order('checked_in_at', { ascending: true }),
      ]);

      if (membersRes.data) {
        setRoomMembers(membersRes.data as unknown as RoomMember[]);
      }
      if (attendanceRes.data) {
        setAttendanceLogs(attendanceRes.data as unknown as AttendanceLog[]);
      }
    },
    [supabase]
  );

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  useEffect(() => {
    if (!activeRoomId) return;
    fetchRoomDetails(activeRoomId);

    // 출석부 및 프로필 상태 실시간 구독
    const channel = supabase
      .channel(`room-sync-${activeRoomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance_logs',
          filter: `room_id=eq.${activeRoomId}`,
        },
        () => fetchRoomDetails(activeRoomId)
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
        },
        () => {
          fetchRoomDetails(activeRoomId);
          supabase
            .from('profiles')
            .select('*')
            .eq('is_public_cam', true)
            .then(({ data }) => {
              if (data) setPublicProfiles(data as Profile[]);
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRoomId, fetchRoomDetails, supabase]);

  // 3. 새 스터디그룹 생성 (누구나 가능, 비밀번호 필수)
  const createRoom = async (
    title: string,
    password: string,
    checkinTime = '08:30:00'
  ) => {
    const { data: newRoomId, error } = await supabase.rpc('create_study_room', {
      p_title: title.trim(),
      p_password: password,
      p_checkin_time: checkinTime,
    });

    if (error) throw error;
    await fetchInitialData();
    if (newRoomId) setActiveRoomId(newRoomId as string);
    return newRoomId as string;
  };

  // 4. 기존 스터디그룹 비밀번호 검증 후 가입
  const joinRoomWithPassword = async (roomId: string, password: string) => {
    const { data: isValid, error } = await supabase.rpc('join_study_room', {
      p_room_id: roomId,
      p_password: password,
    });

    if (error) throw error;
    if (!isValid) {
      throw new Error('그룹 비밀번호가 일치하지 않습니다.');
    }

    await fetchInitialData();
    setActiveRoomId(roomId);
    return true;
  };

  // 5. 오늘 출석 체크 (목표 시간 대비 정시/지각 자동 판정)
  const checkInToday = async () => {
    if (!userId || !activeRoom) return;
    const now = new Date();
    const today = now.toLocaleDateString('en-CA');
    const [targetHour, targetMin] = activeRoom.target_checkin_time
      .split(':')
      .map(Number);

    const targetDate = new Date(now);
    targetDate.setHours(targetHour, targetMin, 0, 0);

    const status = now <= targetDate ? 'present' : 'late';

    const { error } = await supabase.from('attendance_logs').upsert(
      {
        room_id: activeRoom.id,
        user_id: userId,
        study_date: today,
        checked_in_at: now.toISOString(),
        status,
      },
      { onConflict: 'room_id,user_id,study_date' }
    );

    if (error) throw error;
    await fetchRoomDetails(activeRoom.id);
  };

  // 6. 내 활동 상태 변경 (공부중 / 휴식중 / 개발중 / 오프라인)
  const updateMyStatus = async (status: ActivityStatus) => {
    if (!userId) return;
    const { error } = await supabase
      .from('profiles')
      .update({ activity_status: status, updated_at: new Date().toISOString() })
      .eq('id', userId);

    if (!error && myProfile) {
      setMyProfile({ ...myProfile, activity_status: status });
    }
  };

  // 7. 전체 공개 캠 여부 토글
  const togglePublicCam = async () => {
    if (!userId || !myProfile) return;
    const nextVal = !myProfile.is_public_cam;
    const { error } = await supabase
      .from('profiles')
      .update({ is_public_cam: nextVal, updated_at: new Date().toISOString() })
      .eq('id', userId);

    if (!error) {
      setMyProfile({ ...myProfile, is_public_cam: nextVal });
    }
  };

  return {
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
    refreshGroups: fetchInitialData,
  };
}