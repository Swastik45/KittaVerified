import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://kitta-verified.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/legal', '/converter', '/valley', '/guide/'],
        disallow: ['/api/', '/dashboard', '/inbox', '/list-parcel', '/map'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
