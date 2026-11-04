import type { Metadata } from 'next';
import { PscTestInterface } from '@/components/psc/PscTestInterface';

export const metadata: Metadata = {
  title: 'Take Mock Test — PSC Exam | ddotsjobs.com',
};

export default function TestPage({ params }: { params: { id: string } }) {
  return <PscTestInterface testId={params.id} />;
}
