'use client';

import { useEffect, useRef, useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Send, TrendingUp, Zap } from 'lucide-react';

type PageState = 'setup' | 'chat' | 'summary';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const NEGOTIATION_TIPS = [
  '💡 Tip: Ask about base salary vs. total compensation package',
  '💡 Tip: Use data and market comparables to support your ask',
  '💡 Tip: Listen for flexibility in benefits if salary is fixed',
  '💡 Tip: Never accept the first offer immediately',
  '💡 Tip: Focus on value you bring, not personal needs',
];

export function SalaryCoachWizard() {
  const [pageState, setPageState] = useState<PageState>('setup');
  const [sessionId, setSessionId] = useState<string>('');
  const [jobTitle, setJobTitle] = useState('');
  const [currentOffer, setCurrentOffer] = useState('');
  const [targetSalary, setTargetSalary] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const startSessionMutation = trpc.negotiation.start.useMutation();
  const chatMutation = trpc.negotiation.chat.useMutation();
  const benchmarkQuery = trpc.negotiation.getSalaryBenchmark.useQuery(
    { jobTitle, experienceYears: parseInt(experienceYears) || 0 },
    { enabled: jobTitle && experienceYears }
  );

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleStartSession = async () => {
    if (!jobTitle.trim() || !currentOffer.trim() || !targetSalary.trim() || !experienceYears.trim()) {
      alert('Please fill in all fields');
      return;
    }

    try {
      const result = await startSessionMutation.mutateAsync({
        jobTitle,
        currentOffer: parseInt(currentOffer),
        targetSalary: parseInt(targetSalary),
        experienceYears: parseInt(experienceYears),
      });

      setSessionId(result.sessionId);

      // Initial message from HR manager
      const initialMessage: Message = {
        role: 'assistant',
        content: `Hi! I'm your negotiation coach - an HR manager. I see you've been offered ₹${parseInt(currentOffer).toLocaleString()} for the ${jobTitle} role. You're targeting ₹${parseInt(targetSalary).toLocaleString()}. Let's explore what's possible. What's your first thought on the offer?`,
        timestamp: new Date().toISOString(),
      };

      setMessages([initialMessage]);
      setPageState('chat');
    } catch (error) {
      alert('Error starting negotiation session');
    }
  };

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;

    const newUserMessage: Message = {
      role: 'user',
      content: userInput,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setUserInput('');
    setIsLoading(true);

    try {
      const result = await chatMutation.mutateAsync({
        sessionId,
        userMessage: userInput,
      });

      const assistantMessage: Message = {
        role: 'assistant',
        content: result.response,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      if (result.isConluded) {
        setPageState('summary');
      }
    } catch (error) {
      alert('Error sending message');
    } finally {
      setIsLoading(false);
    }
  };

  // Setup Page
  if (pageState === 'setup') {
    return (
      <div className='min-h-screen bg-gradient-to-b from-purple-50 to-white py-12'>
        <div className='mx-auto max-w-2xl px-4'>
          <div className='mb-8 text-center'>
            <h1 className='mb-2 text-4xl font-bold text-gray-900'>Salary Negotiation Coach</h1>
            <p className='text-lg text-gray-600'>Practice negotiating with an AI HR manager. Learn Kerala market rates in real-time.</p>
          </div>

          <Card className='p-8'>
            <div className='space-y-6'>
              <div>
                <label className='block text-sm font-semibold text-gray-700 mb-2'>Job Title</label>
                <Input
                  placeholder='e.g., Senior Developer, Nursing Manager'
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                />
              </div>

              <div className='grid grid-cols-2 gap-4'>
                <div>
                  <label className='block text-sm font-semibold text-gray-700 mb-2'>Current Offer (₹/month)</label>
                  <Input
                    type='number'
                    placeholder='50000'
                    value={currentOffer}
                    onChange={(e) => setCurrentOffer(e.target.value)}
                  />
                </div>
                <div>
                  <label className='block text-sm font-semibold text-gray-700 mb-2'>Your Target (₹/month)</label>
                  <Input
                    type='number'
                    placeholder='75000'
                    value={targetSalary}
                    onChange={(e) => setTargetSalary(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className='block text-sm font-semibold text-gray-700 mb-2'>Years of Experience</label>
                <Input
                  type='number'
                  placeholder='5'
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                />
              </div>

              {benchmarkQuery.data && (
                <Card className='border-l-4 border-l-green-500 bg-green-50 p-4'>
                  <h3 className='mb-3 font-bold text-gray-900'>📊 Kerala Market Benchmark</h3>
                  <div className='space-y-2 text-sm'>
                    <div className='flex justify-between'>
                      <span className='text-gray-700'>Market Range:</span>
                      <span className='font-bold text-gray-900'>
                        ₹{benchmarkQuery.data.min.toLocaleString()} - ₹{benchmarkQuery.data.max.toLocaleString()}
                      </span>
                    </div>
                    <div className='flex justify-between'>
                      <span className='text-gray-700'>Median for {experienceYears} yrs:</span>
                      <span className='font-bold text-green-600'>₹{benchmarkQuery.data.median.toLocaleString()}</span>
                    </div>
                    <div className='flex justify-between'>
                      <span className='text-gray-700'>Gulf Equivalent:</span>
                      <span className='font-bold text-blue-600'>₹{benchmarkQuery.data.gulfEquivalent.toLocaleString()}</span>
                    </div>
                    <p className='mt-2 text-xs text-gray-600 italic'>{benchmarkQuery.data.notes}</p>
                  </div>
                </Card>
              )}

              <Button onClick={handleStartSession} size='lg' className='w-full' disabled={startSessionMutation.isPending}>
                {startSessionMutation.isPending ? <Loader2 className='mr-2 h-5 w-5 animate-spin' /> : <Zap className='mr-2 h-5 w-5' />}
                Start Negotiation Practice
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // Chat Page
  if (pageState === 'chat') {
    return (
      <div className='min-h-screen bg-gray-100 flex flex-col'>
        <div className='flex flex-col lg:flex-row gap-4 flex-1 max-h-screen overflow-hidden'>
          {/* Main Chat */}
          <div className='flex flex-col flex-1 lg:max-w-2xl'>
            {/* Header */}
            <div className='bg-white border-b p-4 shadow-sm'>
              <h2 className='text-lg font-bold text-gray-900'>{jobTitle} Negotiation</h2>
              <div className='mt-2 flex gap-4 text-sm'>
                <span className='text-gray-600'>
                  Offer: <span className='font-bold text-gray-900'>₹{parseInt(currentOffer).toLocaleString()}</span>
                </span>
                <span className='text-gray-600'>
                  Target: <span className='font-bold text-green-600'>₹{parseInt(targetSalary).toLocaleString()}</span>
                </span>
              </div>
            </div>

            {/* Messages */}
            <div ref={chatContainerRef} className='flex-1 overflow-y-auto bg-gray-50 p-4 space-y-4'>
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-gray-900 border border-gray-200 rounded-bl-none'
                    }`}
                  >
                    <p className='text-sm'>{msg.content}</p>
                    <p className={`text-xs mt-1 ${msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'}`}>
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className='flex justify-start'>
                  <div className='bg-white border border-gray-200 rounded-lg rounded-bl-none px-4 py-2'>
                    <Loader2 className='h-5 w-5 animate-spin text-gray-600' />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className='bg-white border-t p-4 shadow-sm'>
              <div className='flex gap-2'>
                <Input
                  placeholder='Your response...'
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !isLoading) {
                      handleSendMessage();
                    }
                  }}
                  disabled={isLoading}
                />
                <Button onClick={handleSendMessage} disabled={isLoading || !userInput.trim()}>
                  <Send className='h-5 w-5' />
                </Button>
              </div>
            </div>
          </div>

          {/* Sidebar with Benchmark & Tips */}
          <div className='hidden lg:flex lg:w-64 flex-col gap-4 p-4'>
            {benchmarkQuery.data && (
              <Card className='p-4 border-l-4 border-l-green-500'>
                <h3 className='mb-3 font-bold text-gray-900 flex items-center gap-2'>
                  <TrendingUp className='h-5 w-5' /> Market Benchmark
                </h3>
                <div className='space-y-2 text-sm'>
                  <div>
                    <p className='text-gray-600'>Min</p>
                    <p className='font-bold text-gray-900'>₹{benchmarkQuery.data.min.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className='text-gray-600'>Median</p>
                    <p className='font-bold text-green-600'>₹{benchmarkQuery.data.median.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className='text-gray-600'>Max</p>
                    <p className='font-bold text-gray-900'>₹{benchmarkQuery.data.max.toLocaleString()}</p>
                  </div>
                  <div className='border-t pt-2 mt-2'>
                    <p className='text-gray-600'>Gulf Equivalent</p>
                    <p className='font-bold text-blue-600'>₹{benchmarkQuery.data.gulfEquivalent.toLocaleString()}</p>
                  </div>
                </div>
              </Card>
            )}

            <Card className='p-4'>
              <h3 className='mb-3 font-bold text-gray-900'>💡 Negotiation Tips</h3>
              <div className='bg-yellow-50 border border-yellow-200 rounded p-3 text-sm text-gray-700 mb-3'>{NEGOTIATION_TIPS[tipIndex]}</div>
              <Button
                variant='outline'
                size='sm'
                className='w-full'
                onClick={() => setTipIndex((prev) => (prev + 1) % NEGOTIATION_TIPS.length)}
              >
                Next Tip
              </Button>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Summary Page
  if (pageState === 'summary') {
    const lastAssistantMsg = messages[messages.length - 1]?.content || '';

    return (
      <div className='min-h-screen bg-gradient-to-b from-green-50 to-white py-12'>
        <div className='mx-auto max-w-2xl px-4'>
          <div className='mb-8 text-center'>
            <h1 className='mb-2 text-3xl font-bold text-gray-900'>Negotiation Summary</h1>
            <p className='text-lg text-gray-600'>See how the negotiation went</p>
          </div>

          <Card className='mb-6 border-l-4 border-l-green-500 bg-green-50 p-6'>
            <h2 className='mb-4 text-xl font-bold text-gray-900'>Session Completed</h2>
            <div className='space-y-3 text-gray-700'>
              <div className='flex justify-between'>
                <span>Job Title:</span>
                <span className='font-bold'>{jobTitle}</span>
              </div>
              <div className='flex justify-between'>
                <span>Initial Offer:</span>
                <span className='font-bold'>₹{parseInt(currentOffer).toLocaleString()}</span>
              </div>
              <div className='flex justify-between'>
                <span>Your Target:</span>
                <span className='font-bold'>₹{parseInt(targetSalary).toLocaleString()}</span>
              </div>
              <div className='border-t pt-3 flex justify-between'>
                <span>HR Recommendation:</span>
                <span className='font-bold text-green-600'>{lastAssistantMsg.match(/₹[\d,]+/)?.[0] || 'Negotiate further'}</span>
              </div>
            </div>
          </Card>

          <Card className='mb-6 p-6'>
            <h3 className='mb-4 font-bold text-gray-900'>Key Takeaways</h3>
            <ul className='space-y-2 text-sm text-gray-700'>
              <li className='flex gap-2'>
                <span>✓</span>
                <span>You negotiated for ₹{parseInt(targetSalary).toLocaleString()}, a {Math.round(((parseInt(targetSalary) - parseInt(currentOffer)) / parseInt(currentOffer)) * 100)}% increase</span>
              </li>
              <li className='flex gap-2'>
                <span>✓</span>
                <span>You presented {messages.filter((m) => m.role === 'user').length} distinct points</span>
              </li>
              <li className='flex gap-2'>
                <span>✓</span>
                <span>Practice tip: Reference market data more to strengthen your position</span>
              </li>
            </ul>
          </Card>

          <div className='flex gap-4'>
            <Button onClick={() => window.location.reload()} variant='outline' className='flex-1'>
              Start Another Session
            </Button>
            <Button className='flex-1'>Share Results</Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
