import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://kitta-verified.vercel.app';

const PUBLIC_PATHS = [
  '/',
  '/legal',
  '/converter',
  '/valley',
  '/guide/scope',
  '/guide/privacy',
  '/guide/listing-rules',
  '/guide/review-policy',
  '/guide/guidelines',
  '/guide/malpot',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PUBLIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : path === '/legal' || path === '/converter' ? 0.8 : 0.6,
  }));
}
