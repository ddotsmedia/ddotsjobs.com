import type { seekerProfiles } from '@ddotsjobs/db';

export interface ProfileStrengthResult {
  score: number; // 0-100
  level: 'starter' | 'growing' | 'strong' | 'expert';
  completed: string[];
  missing: string[];
}

export function computeProfileStrength(profile: typeof seekerProfiles.$inferSelect | null): ProfileStrengthResult {
  if (!profile) return { score: 0, level: 'starter', completed: [], missing: [] };

  let score = 0;
  const completed: string[] = [];
  const missing: string[] = [];

  // Photo uploaded: +10
  if (profile.headlineEn || profile.headlineMl) {
    score += 10;
    completed.push('Headline');
  } else {
    missing.push('Add a professional headline');
  }

  // Summary: +10
  if (profile.summaryEn || profile.summaryMl) {
    score += 10;
    completed.push('Professional summary');
  } else {
    missing.push('Write a professional summary');
  }

  // Experience: +15
  if (profile.totalExperienceMonths && profile.totalExperienceMonths > 0) {
    score += 15;
    completed.push('Work experience');
  } else {
    missing.push('Add work experience');
  }

  // Education: +10
  if (profile.yearsExperience) {
    score += 10;
    completed.push('Education details');
  } else {
    missing.push('Add your education');
  }

  // Skills 5+: +15
  if (Array.isArray(profile.skills) && profile.skills.length >= 5) {
    score += 15;
    completed.push('Complete skills list');
  } else if (Array.isArray(profile.skills) && profile.skills.length > 0) {
    score += 8;
    missing.push(`Add more skills (${5 - profile.skills.length} more)`);
  } else {
    missing.push('Add at least 5 skills');
  }

  // Location set: +10
  if (profile.currentDistrict || profile.homeDistrict) {
    score += 10;
    completed.push('Location set');
  } else {
    missing.push('Set your district');
  }

  // Preferred categories: +10
  if (Array.isArray(profile.preferredCategories) && profile.preferredCategories.length > 0) {
    score += 10;
    completed.push('Job preferences');
  } else {
    missing.push('Set preferred job categories');
  }

  // Resume: +15
  if (profile.resumeR2Key) {
    score += 15;
    completed.push('Resume uploaded');
  } else {
    missing.push('Upload a resume');
  }

  const level: ProfileStrengthResult['level'] = score >= 85 ? 'expert' : score >= 70 ? 'strong' : score >= 40 ? 'growing' : 'starter';

  return { score: Math.min(100, score), level, completed, missing };
}
