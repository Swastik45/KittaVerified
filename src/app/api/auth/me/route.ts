import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/session';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

// Private: never let a browser or shared cache store session state.
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401, headers: NO_STORE });
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          companyName: user.companyName,
          role: user.role,
          createdAt: user.createdAt,
        },
      },
      { headers: NO_STORE }
    );
  } catch (error: any) {
    return NextResponse.json({ authenticated: false, error: error?.message }, { status: 500, headers: NO_STORE });
  }
}
