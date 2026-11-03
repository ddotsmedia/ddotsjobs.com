import type { Metadata } from 'next';
import { CareerPlannerWizard } from '@/components/tools/CareerPlannerWizard';

export const metadata: Metadata = {
  title: 'Career Path Planner — AI-powered roadmap | ddotsjobs.com',
  description: 'Create a personalized career development roadmap with AI. Get skill gaps, learning resources, timeline, and salary progression for Kerala job market.',
};

export default function CareerPlannerPage() {
  return <CareerPlannerWizard />;
}
