import type { Metadata } from 'next';
import { ReturneeProfileCard } from '@/components/returnee/ReturneeProfileCard';

export const metadata: Metadata = {
  title: 'Gulf Returnee Profile — ddotsjobs.com',
  description: 'Manage your Gulf returnee profile, map your skills to Kerala jobs, and access NORKA schemes.',
};

export default function ReturneeProfilePage() {
  return (
    <div className='min-h-screen bg-gray-50 py-12'>
      <div className='mx-auto max-w-2xl px-4'>
        <div className='mb-8'>
          <h1 className='mb-2 text-3xl font-bold text-gray-900'>Gulf Returnee Profile</h1>
          <p className='text-lg text-gray-600'>Update your Gulf experience and skills</p>
        </div>
        <ReturneeProfileCard />
      </div>
    </div>
  );
}
