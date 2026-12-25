import { NextResponse } from 'next/server';
import { sendAccountVerificationOtp } from '@/lib/auth';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const preferredRegion = 'icn1';

export async function POST(request: Request) {
  try {
    const rl = await checkRateLimit(request, { name: 'auth:resend-otp', limit: 5, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many code requests. Please wait before trying again.');
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ error: 'Email address is required.' }, { status: 400 });
    }

    await sendAccountVerificationOtp(email);

    return NextResponse.json({
      message: 'A new verification code has been dispatched to your email.',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to resend code.' }, { status: 400 });
  }
}
