'use client';

import { useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, MapPin, Zap, ExternalLink } from 'lucide-react';

const GULF_COUNTRIES = ['uae', 'saudi_arabia', 'qatar', 'kuwait', 'oman', 'bahrain'];
const KERALA_DISTRICTS = [
  'thiruvananthapuram',
  'kollam',
  'pathanamthitta',
  'alappuzha',
  'kottayam',
  'idukki',
  'ernakulam',
  'thrissur',
  'palakkad',
  'malappuram',
  'kozhikode',
  'wayanad',
  'kannur',
  'kasaragod',
];

export function ReturneeProfileCard() {
  const [isEditing, setIsEditing] = useState(false);
  const [gulfTitle, setGulfTitle] = useState('');
  const [mappedTitles, setMappedTitles] = useState<any>(null);
  const [formData, setFormData] = useState({
    isReturnee: false,
    currentCountry: '',
    totalYearsAbroad: '',
    seekingDistricts: [] as string[],
  });

  const profileQuery = trpc.returneeHub.getMyProfile.useQuery();
  const updateMutation = trpc.returneeHub.updateProfile.useMutation();
  const mapMutation = trpc.returneeHub.mapGulfTitle.useMutation();
  const resourcesQuery = trpc.returneeHub.getResources.useQuery();

  const handleMapTitle = async () => {
    if (!gulfTitle.trim()) {
      alert('Please enter a Gulf job title');
      return;
    }

    try {
      const result = await mapMutation.mutateAsync({
        gulfTitle,
        country: formData.currentCountry,
      });
      setMappedTitles(result);
    } catch {
      alert('Error mapping title. Please try again.');
    }
  };

  const handleSaveProfile = async () => {
    try {
      await updateMutation.mutateAsync({
        isReturnee: formData.isReturnee,
        currentCountry: formData.currentCountry,
        totalYearsAbroad: formData.totalYearsAbroad ? parseInt(formData.totalYearsAbroad) : undefined,
        seekingEmploymentIn: formData.seekingDistricts,
      });
      alert('Profile saved successfully!');
      setIsEditing(false);
      profileQuery.refetch();
    } catch {
      alert('Error saving profile. Please try again.');
    }
  };

  return (
    <div className='space-y-6'>
      {/* Profile Card */}
      <Card className='p-6'>
        <div className='mb-6 flex items-center justify-between'>
          <h2 className='text-xl font-bold text-gray-900'>Your Profile</h2>
          <Button onClick={() => setIsEditing(!isEditing)} variant='outline'>
            {isEditing ? 'Cancel' : 'Edit'}
          </Button>
        </div>

        {profileQuery.isLoading ? (
          <div className='text-center text-gray-600'>
            <Loader2 className='mx-auto mb-2 h-6 w-6 animate-spin' />
            Loading...
          </div>
        ) : (
          <div className='space-y-4'>
            {/* Returnee Toggle */}
            <div>
              <label className='flex items-center gap-3'>
                <input
                  type='checkbox'
                  checked={formData.isReturnee || profileQuery.data?.profile?.isReturnee}
                  onChange={(e) => setFormData({ ...formData, isReturnee: e.target.checked })}
                  disabled={!isEditing}
                  className='h-5 w-5 rounded border-gray-300'
                />
                <span className='font-semibold text-gray-700'>I am a Gulf Returnee</span>
              </label>
            </div>

            {(formData.isReturnee || profileQuery.data?.profile?.isReturnee) && (
              <>
                {/* Gulf Country */}
                <div>
                  <label className='block text-sm font-semibold text-gray-700 mb-2'>Country where you worked</label>
                  <select
                    value={formData.currentCountry || profileQuery.data?.profile?.currentCountry || ''}
                    onChange={(e) => setFormData({ ...formData, currentCountry: e.target.value })}
                    disabled={!isEditing}
                    className='w-full rounded border border-gray-300 px-3 py-2'
                  >
                    <option value=''>Select country</option>
                    {GULF_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Years Abroad */}
                <div>
                  <label className='block text-sm font-semibold text-gray-700 mb-2'>Years abroad</label>
                  <Input
                    type='number'
                    min='1'
                    max='50'
                    value={formData.totalYearsAbroad || profileQuery.data?.profile?.totalYearsAbroad || ''}
                    onChange={(e) => setFormData({ ...formData, totalYearsAbroad: e.target.value })}
                    disabled={!isEditing}
                    placeholder='e.g., 5'
                  />
                </div>

                {/* Districts */}
                <div>
                  <label className='block text-sm font-semibold text-gray-700 mb-2'>Seeking jobs in</label>
                  <div className='space-y-2 max-h-40 overflow-y-auto'>
                    {KERALA_DISTRICTS.map((district) => (
                      <label key={district} className='flex items-center gap-2'>
                        <input
                          type='checkbox'
                          checked={
                            formData.seekingDistricts?.includes(district) ||
                            profileQuery.data?.profile?.seekingEmploymentIn?.includes(district) ||
                            false
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({
                                ...formData,
                                seekingDistricts: [...(formData.seekingDistricts || []), district],
                              });
                            } else {
                              setFormData({
                                ...formData,
                                seekingDistricts: (formData.seekingDistricts || []).filter((d) => d !== district),
                              });
                            }
                          }}
                          disabled={!isEditing}
                          className='h-4 w-4 rounded border-gray-300'
                        />
                        <span className='text-sm text-gray-700 capitalize'>{district.replace(/_/g, ' ')}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {isEditing && (
              <Button onClick={handleSaveProfile} className='w-full mt-4' disabled={updateMutation.isPending}>
                {updateMutation.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                Save Profile
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Skill Mapper */}
      <Card className='p-6'>
        <h2 className='mb-4 text-xl font-bold text-gray-900 flex items-center gap-2'>
          <MapPin className='h-5 w-5' /> Gulf to Kerala Skill Mapper
        </h2>
        <p className='mb-4 text-sm text-gray-600'>
          Enter your Gulf job title to find matching Kerala job titles and salary ranges
        </p>

        <div className='space-y-4'>
          <div className='flex gap-2'>
            <Input
              placeholder='e.g., Senior Nurse, Construction Manager, Electrical Technician'
              value={gulfTitle}
              onChange={(e) => setGulfTitle(e.target.value)}
            />
            <Button onClick={handleMapTitle} disabled={mapMutation.isPending} className='whitespace-nowrap'>
              {mapMutation.isPending ? <Loader2 className='h-5 w-5 animate-spin' /> : <Zap className='h-5 w-5' />}
            </Button>
          </div>

          {mappedTitles && (
            <div className='space-y-3 bg-blue-50 p-4 rounded-lg'>
              <div>
                <p className='text-sm text-gray-600 mb-1'>Primary Match</p>
                <p className='font-bold text-gray-900 text-lg'>{mappedTitles.primary_title}</p>
                {mappedTitles.explanation_ml && <p className='text-sm text-gray-700 mt-1'>{mappedTitles.explanation_ml}</p>}
              </div>

              {mappedTitles.kerala_titles.length > 1 && (
                <div>
                  <p className='text-sm text-gray-600 mb-2'>Other Matching Roles:</p>
                  <div className='flex flex-wrap gap-2'>
                    {mappedTitles.kerala_titles.slice(1).map((title: string, idx: number) => (
                      <Badge key={idx} variant='secondary'>
                        {title}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {mappedTitles.suggested_categories.length > 0 && (
                <div>
                  <p className='text-sm text-gray-600 mb-2'>Category Tags:</p>
                  <div className='flex flex-wrap gap-2'>
                    {mappedTitles.suggested_categories.map((cat: string, idx: number) => (
                      <Badge key={idx} variant='outline'>
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <p className='text-xs text-gray-500'>
                Match confidence: {Math.round(mappedTitles.confidence * 100)}%
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Resources */}
      {resourcesQuery.data && (
        <Card className='p-6'>
          <h2 className='mb-4 text-xl font-bold text-gray-900'>NORKA & Support Resources</h2>

          <div className='space-y-4'>
            {/* NORKA */}
            <div>
              <h3 className='font-bold text-gray-900 mb-2'>NORKA Schemes</h3>
              <div className='space-y-2'>
                {resourcesQuery.data.norka.map((scheme: any, idx: number) => (
                  <a
                    key={idx}
                    href={scheme.link}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='flex items-center justify-between rounded-lg border border-gray-200 p-3 hover:bg-gray-50'
                  >
                    <div>
                      <p className='font-semibold text-gray-900'>{scheme.title}</p>
                      <p className='text-sm text-gray-600'>{scheme.description}</p>
                    </div>
                    <ExternalLink className='h-4 w-4 text-gray-400' />
                  </a>
                ))}
              </div>
            </div>

            {/* Banks */}
            <div>
              <h3 className='font-bold text-gray-900 mb-2'>Financial Services</h3>
              <div className='space-y-2'>
                {resourcesQuery.data.banks.map((service: any, idx: number) => (
                  <a
                    key={idx}
                    href={service.link}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='flex items-center justify-between rounded-lg border border-gray-200 p-3 hover:bg-gray-50'
                  >
                    <div>
                      <p className='font-semibold text-gray-900'>{service.title}</p>
                      <p className='text-sm text-gray-600'>{service.description}</p>
                    </div>
                    <ExternalLink className='h-4 w-4 text-gray-400' />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
