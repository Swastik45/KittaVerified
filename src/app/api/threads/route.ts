import { Role } from '@prisma/client';
import prisma from '@/lib/dbconnect';
import { getUserFromRequest } from '@/lib/session';
import { noStoreJson } from '@/lib/http';

export const preferredRegion = 'icn1';
// Reads session cookies Ã¢â‚¬â€ must never be statically prerendered at build.
export const dynamic = 'force-dynamic';

/** List threads for the current user (buyer or owner side). Admin context not listed here. */
export async function GET(request: Request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return noStoreJson({ error: 'Unauthorized.' }, { status: 401 });
    if (user.role === Role.ADMIN) {
      return noStoreJson({ error: 'Admins moderate threads via report tickets.' }, { status: 403 });
    }

    const threads = await prisma.inquiryThread.findMany({
      where: { OR: [{ buyerId: user.id }, { ownerId: user.id }] },
      include: {
        listing: { select: { id: true, title: true, locationName: true, price: true, listingStatus: true } },
        buyer: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { body: true, attachmentKey: true, createdAt: true, senderId: true },
        },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return noStoreJson({ threads });
  } catch (error) {
    console.error('Failed to list threads:', error);
    return noStoreJson({ error: 'Failed to load inquiries.' }, { status: 500 });
  }
}
