'use client';

import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';

export function PscResultsView({ attemptId }: { attemptId: string }) {
  const attemptQuery = trpc.psc.getAttempt.useQuery({ attemptId });
  const data = attemptQuery.data;

  if (attemptQuery.isLoading) return <div className='min-h-screen flex items-center justify-center'><Loader2 className='h-8 w-8 animate-spin' /></div>;
  if (!data) return <div className='min-h-screen flex items-center justify-center text-red-600'>Results not found</div>;

  const { attempt, test, questions } = data;
  const percentage = Math.round((attempt.score / attempt.totalQuestions) * 100);
  const passed = percentage >= ((test?.passScore || 40) / 100) * 100;

  return (
    <div className='min-h-screen bg-gray-50 py-12'>
      <div className='mx-auto max-w-3xl px-4'>
        {/* Score Card */}
        <Card className={`mb-8 p-8 text-center ${passed ? 'border-l-4 border-l-green-500 bg-green-50' : 'border-l-4 border-l-red-500 bg-red-50'}`}>
          <h1 className='mb-2 text-4xl font-bold text-gray-900'>{percentage}%</h1>
          <p className='mb-4 text-gray-600'>Score: {attempt.score} / {attempt.totalQuestions}</p>
          <Badge variant={passed ? 'default' : 'destructive'} className='text-lg px-4 py-2'>
            {passed ? '✓ PASSED' : '✗ FAILED'}
          </Badge>
          {attempt.timeSpentSeconds && (
            <p className='mt-4 text-sm text-gray-600'>
              Time: {Math.floor(attempt.timeSpentSeconds / 60)}:{String(attempt.timeSpentSeconds % 60).padStart(2, '0')}
            </p>
          )}
        </Card>

        {/* Answer Review */}
        <Card className='p-6'>
          <h2 className='mb-4 text-2xl font-bold text-gray-900'>Answer Review</h2>
          <div className='space-y-4'>
            {(questions as any[]).map((q, idx) => {
              const userAnswer = attempt.answers.find((a: any) => a.questionIndex === idx);
              const isCorrect = userAnswer?.selectedIndex === q.correctIndex;

              return (
                <div key={idx} className={`border rounded-lg p-4 ${isCorrect ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                  <p className='mb-2 font-semibold text-gray-900'>Q{idx + 1}: {q.question}</p>

                  <div className='mb-3 space-y-1 text-sm'>
                    <p className={isCorrect ? 'text-green-700' : 'text-red-700'}>
                      {isCorrect ? '✓ Correct' : '✗ Incorrect'}
                    </p>
                    {userAnswer && <p className='text-gray-700'>Your answer: <strong>{q.options[userAnswer.selectedIndex]}</strong></p>}
                    {!isCorrect && <p className='text-green-700'>Correct answer: <strong>{q.options[q.correctIndex]}</strong></p>}
                    {q.explanation && <p className='mt-2 text-gray-700'><em>{q.explanation}</em></p>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Actions */}
        <div className='mt-8 flex gap-4'>
          <Link href='/psc/mock-tests' className='flex-1'>
            <Button className='w-full' variant='outline'>
              Back to Tests
            </Button>
          </Link>
          <Link href='/psc/mock-tests' className='flex-1'>
            <Button className='w-full'>Take Another Test</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
