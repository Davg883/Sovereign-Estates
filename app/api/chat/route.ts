import { NextRequest, NextResponse } from 'next/server';
import { handleChatRequest } from '../../../api/chat';

const SUCCESS_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const response = await handleChatRequest({
      method: 'POST',
      body,
    });

    return NextResponse.json(response.body ?? {}, {
      status: response.status ?? 200,
      headers: SUCCESS_HEADERS,
    });
  } catch (error) {
    console.error('[FINAL CHAT API CATCH] Unhandled Chat Error:', error);
    return NextResponse.json(
      {
        message: 'I am struggling to reach the Sovereign DataVault right now. Please try again shortly.',
      },
      {
        status: 200,
        headers: SUCCESS_HEADERS,
      },
    );
  }
}
