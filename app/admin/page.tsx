import { authenticated } from './session';
import { getSnapshot } from './storage';
import { Login, Editor } from './panel';
import './panel.css';
export const metadata = {
  title: 'Site administration',
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  if (!(await authenticated()))
    return <Login configured={Boolean(process.env.ADMIN_PASSWORD)} />;
  const snapshot = await getSnapshot();
  return <Editor snapshot={snapshot} />;
}
