'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, Clock } from 'lucide-react';

export function PscTestInterface({ testId }: { testId: string }) {
  const router = useRouter();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const testQuery = trpc.psc.getTest.useQuery({ testId });
  const questionsQuery = trpc.psc.getTestQuestions.useQuery({ testId });
  const submitMutation = trpc.psc.submitTest.useMutation();

  useEffect(() => {
    if (testQuery.data) {
      setTimeLeft(testQuery.data.durationMinutes * 60);
    }
  }, [testQuery.data]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  useEffect(() => {
    if (timeLeft === 0 && testQuery.data) {
      handleSubmit();
    }
  }, [timeLeft]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const answerArray = Object.entries(answers).map(([idx, selected]) => ({ questionIndex: parseInt(idx), selectedIndex: selected }));
    try {
      const result = await submitMutation.mutateAsync({
        testId,
        answers: answerArray,
        timeSpentSeconds: (testQuery.data?.durationMinutes || 1) * 60 - timeLeft,
      });
      router.push(`/psc/results/${result.attemptId}`);
    } catch (error) {
      alert('Error submitting test');
      setIsSubmitting(false);
    }
  };

  if (testQuery.isLoading || questionsQuery.isLoading) return <div className='min-h-screen flex items-center justify-center'><Loader2 className='h-8 w-8 animate-spin' /></div>;

  const questions = questionsQuery.data || [];
  const q = questions[currentQuestion];
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className='min-h-screen bg-gray-50 py-8'>
      <div className='mx-auto max-w-2xl px-4'>
        {/* Header */}
        <Card className='mb-6 p-4 flex items-center justify-between'>
          <div>
            <h1 className='text-xl font-bold text-gray-900'>{testQuery.data?.title}</h1>
            <p className='text-sm text-gray-600'>Question {currentQuestion + 1} of {testQuery.data?.totalQuestions}</p>
          </div>
          <div className='text-right flex items-center gap-4'>
            <div className='flex items-center gap-2'>
              <Clock className='h-5 w-5 text-red-600' />
              <span className={`font-bold text-lg ${timeLeft < 60 ? 'text-red-600' : 'text-gray-900'}`}>
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
            </div>
          </div>
        </Card>

        {/* Question */}
        {q && (
          <Card className='mb-6 p-6'>
            <h2 className='mb-6 text-lg font-semibold text-gray-900'>{q.question}</h2>

            <div className='space-y-3 mb-6'>
              {q.options.map((option: string, idx: number) => (
                <label key={idx} className='flex items-start gap-3 p-4 border rounded-lg cursor-pointer hover:bg-blue-50' style={{ borderColor: answers[currentQuestion] === idx ? '#3B82F6' : '#E5E7EB', backgroundColor: answers[currentQuestion] === idx ? '#EFF6FF' : 'white' }}>
                  <input
                    type='radio'
                    name='answer'
                    checked={answers[currentQuestion] === idx}
                    onChange={() => setAnswers({ ...answers, [currentQuestion]: idx })}
                    className='mt-1'
                  />
                  <span className='text-gray-900'>{option}</span>
                </label>
              ))}
            </div>

            {/* Navigation */}
            <div className='flex gap-4'>
              <Button onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))} disabled={currentQuestion === 0} variant='outline'>
                Previous
              </Button>
              {currentQuestion < questions.length - 1 ? (
                <Button onClick={() => setCurrentQuestion(currentQuestion + 1)} className='flex-1'>
                  Next
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={isSubmitting} className='flex-1'>
                  {isSubmitting ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : null}
                  Submit Test
                </Button>
              )}
            </div>
          </Card>
        )}

        {/* Progress */}
        <Card className='p-4'>
          <p className='text-sm text-gray-600 mb-2'>Progress: {Object.keys(answers).length} answered</p>
          <div className='w-full bg-gray-200 rounded-full h-2'>
            <div
              className='bg-blue-600 h-2 rounded-full transition-all'
              style={{ width: `${(Object.keys(answers).length / (testQuery.data?.totalQuestions || 1)) * 100}%` }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
