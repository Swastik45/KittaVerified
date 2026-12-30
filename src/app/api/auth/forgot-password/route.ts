import { NextResponse } from 'next/server';
import { sendForgotPasswordOtp } from '@/lib/auth';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const preferredRegion = 'icn1';

export async function POST(request: Request) {
  try {
    const rl = await checkRateLimit(request, { name: 'auth:forgot-password', limit: 5, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many reset requests. Please wait before trying again.');
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ error: 'Email address is required.' }, { status: 400 });
    }

    await sendForgotPasswordOtp(email);

    return NextResponse.json({
      message: 'If an account exists for this email, a password reset code has been sent.',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to process request.' }, { status: 400 });
  }
}
