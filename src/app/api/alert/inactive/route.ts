import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('nickname, phone_number, sms_alert_enabled')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.sms_alert_enabled) {
      return NextResponse.json({
        sent: false,
        reason: 'SMS 알림 수신이 비활성화되어 있습니다.',
      });
    }

    const targetPhone = (profile.phone_number || '').replace(/[^0-9]/g, '');
    const adminPhone = (process.env.ADMIN_PHONE_NUMBER || '').replace(
      /[^0-9]/g,
      ''
    );

    if (!targetPhone) {
      return NextResponse.json({
        sent: false,
        reason: '등록된 휴대폰 번호가 없습니다.',
      });
    }

    // 관리자(발신자) 본인 번호는 문자 발송 대상에서 제외
    if (adminPhone && targetPhone === adminPhone) {
      return NextResponse.json({
        sent: false,
        skipped: true,
        reason: '관리자 번호는 문자 발송 대상에서 제외됩니다.',
      });
    }

    const gatewayUrl = (process.env.SMS_GATEWAY_URL || '').trim();
    const gatewayToken = (process.env.SMS_GATEWAY_TOKEN || '').trim();

    // 게이트웨이 앱 연결 전 대기 상태 처리
    if (!gatewayUrl) {
      return NextResponse.json({
        sent: false,
        pendingGateway: true,
        targetPhone,
        reason:
          '수신 번호는 정상 등록되었습니다. (관리자 SMS 게이트웨이 앱 연동 후 실제 문자가 발송됩니다)',
      });
    }

    const smsText = `[임용 캠스터디] ${profile.nickname}님, 1시간 동안 움직임이 감지되지 않았습니다. 다시 자리로 돌아와 공부하세요!`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (gatewayToken) {
      headers['Authorization'] = `Bearer ${gatewayToken}`;
    }

    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: targetPhone,
        message: smsText,
        userId: user.id,
        nickname: profile.nickname,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { sent: false, error: `SMS 게이트웨이 응답 오류: ${errText}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ sent: true, to: targetPhone });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'SMS 발송 처리 중 오류 발생';
    return NextResponse.json({ sent: false, error: message }, { status: 500 });
  }
}