import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
export const cookieName = 'site_editor';
export const duration = 8 * 60 * 60;
export function equal(a: string, b: string) {
  const digest = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}
export function token(expires: string) {
  return (
    expires +
    '.' +
    createHmac('sha256', process.env.ADMIN_PASSWORD!)
      .update('editor-session/' + expires)
      .digest('hex')
  );
}
export async function authenticated() {
  const value = (await cookies()).get(cookieName)?.value || '';
  const expires = value.split('.')[0];
  return Boolean(
    process.env.ADMIN_PASSWORD &&
      Number(expires) > Date.now() &&
      equal(value, token(expires)),
  );
}
