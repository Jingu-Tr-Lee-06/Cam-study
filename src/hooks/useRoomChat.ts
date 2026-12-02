'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { ChatMessage } from '@/types/study';

export function useRoomChat(
  roomId: string | null,
  userId: string | null,
  nickname: string
) {
  const supabase = createClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const fetchMessages = useCallback(async () => {
    if (!roomId) {
      setMessages([]);
      return;
    }

    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (data) setMessages(data as ChatMessage[]);
  }, [roomId, supabase]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`chat-room-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, supabase]);

  const sendMessage = async (
    content: string,
    messageType: 'user' | 'system' = 'user'
  ) => {
    if (!roomId || !userId || !content.trim()) return;

    await supabase.from('chat_messages').insert({
      room_id: roomId,
      user_id: userId,
      nickname: messageType === 'system' ? '시스템' : nickname,
      content: content.trim(),
      message_type: messageType,
    });
  };

  return {
    messages,
    sendMessage,
  };
}