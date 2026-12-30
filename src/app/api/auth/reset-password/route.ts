import { NextResponse } from 'next/server';
import { resetPasswordWithOtp } from '@/lib/auth';
import { checkRateLimit, rateLimitResponse } from '@/lib/rateLimit';

export const preferredRegion = 'icn1';

export async function POST(request: Request) {
  try {
    const rl = await checkRateLimit(request, { name: 'auth:reset-password', limit: 8, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) return rateLimitResponse(rl, 'Too many reset attempts. Please wait before trying again.');
    const body = await request.json();
    const { email, otp, newPassword } = body;

    if (!email || !otp || !newPassword) {
      return NextResponse.json({ error: 'Email, reset code, and new password are required.' }, { status: 400 });
    }

    await resetPasswordWithOtp(email, otp, newPassword);

    return NextResponse.json({
      message: 'Password successfully updated! You can now sign in with your new password.',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Password reset failed.' }, { status: 400 });
  }
}
