import { getUserFromRequest } from '@/lib/session';
import { noStoreJson } from '@/lib/http';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);

    if (!user) {
      return noStoreJson({ authenticated: false, user: null }, { status: 401 });
    }

    return noStoreJson({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        companyName: user.companyName,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    return noStoreJson({ authenticated: false, error: error?.message }, { status: 500 });
  }
}
