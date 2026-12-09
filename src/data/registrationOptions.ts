import type {
  EducationLevel,
  EducationalBackground,
  ProgrammingExperience,
  StudiedTopic,
  UserProfile,
} from '../types/game';

export const EDUCATIONAL_BACKGROUND_OPTIONS: ReadonlyArray<{
  value: EducationalBackground;
  label: string;
}> = [
  { value: 'self_learner', label: 'Self-Learner' },
  { value: 'high_school', label: 'High School Student' },
  { value: 'university', label: 'University / Faculty Student' },
  { value: 'other', label: 'Other' },
];

export const PROGRAMMING_EXPERIENCE_OPTIONS: ReadonlyArray<{
  value: ProgrammingExperience;
  label: string;
}> = [
  { value: 'never', label: 'Never studied programming.' },
  { value: 'basics', label: 'I have learned a few basic concepts.' },
  {
    value: 'school_university',
    label: 'I have studied programming at school or university.',
  },
  {
    value: 'practiced',
    label: 'I have practiced programming and written code before.',
  },
  {
    value: 'small_projects',
    label: 'I have built small programming projects.',
  },
];

export const PREVIOUS_TOPIC_OPTIONS: ReadonlyArray<{
  value: StudiedTopic;
  label: string;
}> = [
  { value: 'variables', label: 'Variables' },
  { value: 'conditions', label: 'Conditions' },
  { value: 'loops', label: 'Loops' },
  { value: 'functions', label: 'Functions' },
  { value: 'none', label: 'None of these' },
];

export function deriveLegacyEducationLevel(
  background: EducationalBackground
): EducationLevel {
  if (background === 'high_school') return 'high_school';
  if (background === 'university') return 'university';
  return 'other';
}

export function resolveEducationalBackground(
  profile?: Partial<UserProfile> | null
): EducationalBackground {
  if (profile?.educationalBackground) return profile.educationalBackground;
  if (profile?.educationLevel === 'high_school') return 'high_school';
  if (profile?.educationLevel === 'university') return 'university';
  return 'other';
}

export function toggleStudiedTopicSelection(
  current: StudiedTopic[],
  topic: StudiedTopic
): StudiedTopic[] {
  if (topic === 'none') {
    return current.includes('none') ? [] : ['none'];
  }
  const withoutNone = current.filter((t) => t !== 'none');
  if (withoutNone.includes(topic)) {
    return withoutNone.filter((t) => t !== topic);
  }
  return [...withoutNone, topic];
}

const PROFILE_CONTEXT_PREFIX = 'codebreakers_profile_context_v1_';

export function saveLocalProfileContext(user: UserProfile): void {
  if (typeof window === 'undefined' || !user?.id) return;
  try {
    const payload = {
      educationalBackground: user.educationalBackground,
      otherBackground: user.otherBackground,
      programmingExperience: user.programmingExperience,
      previouslyStudiedTopics: user.previouslyStudiedTopics,
    };
    window.localStorage.setItem(
      `${PROFILE_CONTEXT_PREFIX}${user.id}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeWithLocalProfileContext(user: UserProfile): UserProfile {
  if (typeof window === 'undefined' || !user?.id) return user;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CONTEXT_PREFIX}${user.id}`);
    if (!raw) return user;
    const saved = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ...user,
      educationalBackground:
        user.educationalBackground ?? saved.educationalBackground,
      otherBackground: user.otherBackground ?? saved.otherBackground,
      programmingExperience:
        user.programmingExperience ?? saved.programmingExperience,
      previouslyStudiedTopics:
        user.previouslyStudiedTopics && user.previouslyStudiedTopics.length > 0
          ? user.previouslyStudiedTopics
          : saved.previouslyStudiedTopics,
    };
  } catch {
    return user;
  }
}
