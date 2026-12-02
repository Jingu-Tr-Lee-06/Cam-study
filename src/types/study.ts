export type ActivityStatus = 'online' | 'resting' | 'developing' | 'offline';

export interface Profile {
  id: string;
  nickname: string;
  phone_number: string | null;
  activity_status: ActivityStatus;
  is_public_cam: boolean;
  sms_alert_enabled: boolean;
  discord_webhook_url: string | null;
  updated_at: string;
}

export interface StudyRoom {
  id: string;
  title: string;
  owner_id: string | null;
  target_checkin_time: string;
  created_at: string;
}

export interface RoomMember {
  id: string;
  room_id: string;
  user_id: string;
  role: 'leader' | 'member';
  joined_at: string;
  profile?: Profile;
}

export interface AttendanceLog {
  id: string;
  room_id: string;
  user_id: string;
  study_date: string;
  checked_in_at: string;
  status: 'present' | 'late' | 'absent';
  profile?: Profile;
}

export interface StudySubject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sort_order: number;
}

export interface DailyPlanner {
  id: string;
  user_id: string;
  subject_id: string | null;
  study_date: string;
  task_title: string;
  is_completed: boolean;
  target_minutes: number;
}

export interface SubjectStudyLog {
  id: string;
  user_id: string;
  subject_id: string;
  study_date: string;
  total_seconds: number;
  is_running: boolean;
  last_started_at: string | null;
  subject?: StudySubject;
  profile?: Profile;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  user_id: string | null;
  nickname: string;
  content: string;
  message_type: 'user' | 'system';
  created_at: string;
}