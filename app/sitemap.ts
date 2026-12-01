import type { MetadataRoute } from 'next';
import { pages, siteOrigin } from './site-metadata';

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.keys(pages).map(path => ({ url: siteOrigin + path }));
}
