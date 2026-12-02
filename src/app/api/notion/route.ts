import { NextResponse } from 'next/server';
import { Client } from '@notionhq/client';
import { createClient } from '@/lib/supabase/server';

interface NotionPublishPayload {
  notionToken: string;
  databaseId: string;
  studyDate: string;
  totalStudyText: string;
  subjectBreakdown: { name: string; durationText: string }[];
  completedTasks: string[];
  reflection: string;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload: NotionPublishPayload = await request.json();
    const {
      notionToken,
      databaseId,
      studyDate,
      totalStudyText,
      subjectBreakdown,
      completedTasks,
      reflection,
    } = payload;

    if (!notionToken || !databaseId) {
      return NextResponse.json(
        { error: 'Notion Integration Token과 Database ID를 입력해 주세요.' },
        { status: 400 }
      );
    }

    const notion = new Client({ auth: notionToken.trim() });

    const subjectLines =
      subjectBreakdown.length > 0
        ? subjectBreakdown.map((s) => `• ${s.name}: ${s.durationText}`).join('\n')
        : '• 기록된 과목 시간 없음';

    const taskLines =
      completedTasks.length > 0
        ? completedTasks.map((t) => `✅ ${t}`).join('\n')
        : '• 완료한 플래너 항목 없음';

    const response = await notion.pages.create({
      parent: { database_id: databaseId.trim() },
      properties: {
        Name: {
          title: [
            {
              text: {
                content: `[${studyDate}] 임용 공부 일지 (${totalStudyText})`,
              },
            },
          ],
        },
      },
      children: [
        {
          object: 'block',
          type: 'heading_2',
          heading_2: {
            rich_text: [{ type: 'text', text: { content: '⏱ 오늘의 순공 시간' } }],
          },
        },
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: { content: `총 순공 시간: ${totalStudyText}\n${subjectLines}` },
              },
            ],
          },
        },
        {
          object: 'block',
          type: 'heading_2',
          heading_2: {
            rich_text: [{ type: 'text', text: { content: '📋 완료한 공부 플래너' } }],
          },
        },
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: taskLines } }],
          },
        },
        {
          object: 'block',
          type: 'heading_2',
          heading_2: {
            rich_text: [{ type: 'text', text: { content: '✍️ 오늘의 학습 회고' } }],
          },
        },
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: { content: reflection.trim() || '작성된 회고 없음' },
              },
            ],
          },
        },
      ],
    });

    return NextResponse.json({
      success: true,
      pageId: response.id,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Notion 페이지 생성에 실패했습니다.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}