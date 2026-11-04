'use client';

import { trpc } from '@/lib/trpc';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';

export function ProfileStrengthMeter() {
  const strengthQuery = trpc.seeker.getProfileStrength.useQuery();

  if (strengthQuery.isLoading) return <Loader2 className='h-6 w-6 animate-spin' />;
  if (!strengthQuery.data) return null;

  const { score, level, completed, missing } = strengthQuery.data;
  const color = score >= 85 ? 'text-green-600' : score >= 70 ? 'text-blue-600' : score >= 40 ? 'text-yellow-600' : 'text-red-600';
  const bgColor = score >= 85 ? 'bg-green-50' : score >= 70 ? 'bg-blue-50' : score >= 40 ? 'bg-yellow-50' : 'bg-red-50';

  return (
    <Card className={`p-4 ${bgColor}`}>
      <div className='flex items-center justify-between mb-3'>
        <h3 className='font-bold text-gray-900'>Profile Strength</h3>
        <Badge variant={level === 'expert' ? 'default' : 'secondary'}>{score}%</Badge>
      </div>

      {/* Progress bar */}
      <div className='w-full bg-gray-200 rounded-full h-3 mb-3 overflow-hidden'>
        <div className={`h-3 rounded-full transition-all ${color === 'text-green-600' ? 'bg-green-600' : color === 'text-blue-600' ? 'bg-blue-600' : color === 'text-yellow-600' ? 'bg-yellow-600' : 'bg-red-600'}`} style={{ width: `${score}%` }} />
      </div>

      <p className={`text-sm font-semibold ${color} mb-2`}>{level.charAt(0).toUpperCase() + level.slice(1)}</p>

      {missing.length > 0 && (
        <div className='text-sm'>
          <p className='font-semibold text-gray-900 mb-1'>Top suggestions:</p>
          <ul className='space-y-1'>
            {missing.slice(0, 2).map((item, i) => (
              <li key={i} className='text-gray-700'>• {item}</li>
            ))}
          </ul>
          <Link href='/seeker/profile/setup' className='text-sm text-blue-600 hover:underline inline-block mt-2'>
            Complete profile →
          </Link>
        </div>
      )}

      {missing.length === 0 && (
        <p className='text-sm text-green-700'>✓ Profile complete!</p>
      )}
    </Card>
  );
}
