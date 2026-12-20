import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import { archive, sessions } from '../results';
import { ResultsTable } from './table';

export const generateMetadata = () => publicMetadata('/results/');

export default async function ResultsPage() {
  const { content: records } = await getSnapshot();
  return (
    <main id="main" className="result-room">
      <div className="archive-head">
        <h1>CTF Results</h1>
      </div>
      <ResultsTable events={archive(records)} sessions={sessions} />
    </main>
  );
}
