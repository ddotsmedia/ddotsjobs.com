import type { Metadata } from 'next';
import { SalaryCoachWizard } from '@/components/tools/SalaryCoachWizard';

export const metadata: Metadata = {
  title: 'Salary Negotiation Coach — AI Role-Play | ddotsjobs.com',
  description: 'Practice salary negotiation with an AI HR manager. Get real-time market benchmarks and negotiation strategies for Kerala jobs.',
};

export default function SalaryCoachPage() {
  return <SalaryCoachWizard />;
}
