import { getSnapshot } from './admin/storage';
import { pageMetadata, type pages } from './site-metadata';
export async function publicMetadata(path: keyof typeof pages) {
  const { content } = await getSnapshot();
  const page = content.seo.find((entry) => entry.path === path)!;
  return pageMetadata(
    path,
    { title: page.title, description: page.description },
    content.general.name,
    content.media.shareImage,
  );
}
