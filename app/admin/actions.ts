'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { authenticated, cookieName, duration, equal, token } from './session';
import { storeContent } from './storage';
import { validate } from './model';
export async function login(_: string, form: FormData) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !equal(String(form.get('password')), secret))
    return 'Incorrect password.';
  (await cookies()).set(
    cookieName,
    token(String(Date.now() + duration * 1000)),
    {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      path: '/admin',
      maxAge: duration,
    },
  );
  return '';
}
export async function logout() {
  (await cookies()).delete({ name: cookieName, path: '/admin' });
}
export async function publish(revision: number, value: unknown) {
  if (!(await authenticated()))
    return 'Your session expired. Sign in again to publish.';
  if (!Number.isSafeInteger(revision) || revision < 0)
    return 'Invalid revision.';
  try {
    validate(value);
  } catch (error) {
    return (error as Error).message;
  }
  try {
    if (!(await storeContent(revision, value)))
      return 'Another editor published changes. Reload to review the current version.';
  } catch {
    return 'Could not save. Check the content storage configuration and try again.';
  }
  revalidatePath('/', 'layout');
  return '';
}
