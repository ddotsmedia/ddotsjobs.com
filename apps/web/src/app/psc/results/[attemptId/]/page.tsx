import type { Metadata } from 'next';
import { PscResultsView } from '@/components/psc/PscResultsView';

export const metadata: Metadata = {
  title: 'Test Results — PSC Mock Test | ddotsjobs.com',
};

export default function ResultsPage({ params }: { params: { attemptId: string } }) {
  return <PscResultsView attemptId={params.attemptId} />;
}
