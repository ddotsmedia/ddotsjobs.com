import type { Metadata } from 'next';
import { getServerTrpc } from '@/lib/trpc/server';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'PSC Mock Tests — Practice Exams | ddotsjobs.com',
  description: 'Take Kerala PSC mock tests for LDC, LGS, and other positions. Timed practice with instant results.',
};

export default async function MockTestsPage() {
  const trpc = await getServerTrpc();
  const tests = await trpc.psc.listTests({ limit: 50 });

  const groupedBySubject = tests.reduce((acc: Record<string, any[]>, test) => {
    if (!acc[test.subject]) acc[test.subject] = [];
    acc[test.subject].push(test);
    return acc;
  }, {});

  return (
    <div className='min-h-screen bg-gray-50 py-12'>
      <div className='mx-auto max-w-4xl px-4'>
        <div className='mb-8'>
          <h1 className='mb-2 text-4xl font-bold text-gray-900'>PSC Mock Tests</h1>
          <p className='text-lg text-gray-600'>Practice with timed exams and instant results</p>
        </div>

        {Object.entries(groupedBySubject).map(([subject, subjectTests]) => (
          <div key={subject} className='mb-8'>
            <h2 className='mb-4 text-2xl font-bold text-gray-900'>{subject}</h2>
            <div className='grid gap-4 md:grid-cols-2'>
              {subjectTests.map((test: any) => (
                <Card key={test.id} className='p-6 hover:shadow-lg transition-shadow'>
                  <h3 className='mb-2 text-lg font-bold text-gray-900'>{test.title}</h3>
                  <div className='mb-4 space-y-1 text-sm text-gray-600'>
                    <p>Questions: {test.totalQuestions}</p>
                    <p>Duration: {test.durationMinutes} minutes</p>
                    <div className='pt-2'>
                      <Badge variant={test.difficulty === 'hard' ? 'destructive' : test.difficulty === 'medium' ? 'secondary' : 'outline'}>
                        {test.difficulty}
                      </Badge>
                    </div>
                  </div>
                  <Link href={`/psc/mock-tests/${test.id}`}>
                    <Button className='w-full'>Start Test</Button>
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
