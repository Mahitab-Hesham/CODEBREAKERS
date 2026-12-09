export type GameScreen =
  | 'AUTH'
  | 'ACCESSIBILITY_ONBOARDING'
  | 'LOCAL_STORAGE_IMPORT_PROMPT'
  | 'WELCOME'
  | 'ABOUT_CODEBREAKERS'
  | 'LAUNCH'
  | 'MAIN_MENU'
  | 'PLACEMENT_ASSESSMENT'
  | 'PLACEMENT_RESULTS'
  | 'CODING_MAZE'
  | 'MISSION_DOCS'
  | 'MISSION_SUMMARY'
  | 'CHALLENGE'
  | 'PROGRESS_REPORT'
  | 'HOW_TO_PLAY'
  | 'SETTINGS';

export type ByteEmotion =
  | 'IDLE'
  | 'HAPPY'
  | 'EXCITED'
  | 'SAD'
  | 'THINKING'
  | 'CURIOUS'
  | 'CELEBRATING'
  | 'PROUD';

export type EducationLevel = 'high_school' | 'university' | 'other';

export type EducationalBackground =
  | 'self_learner'
  | 'high_school'
  | 'university'
  | 'other';

export type ProgrammingExperience =
  | 'never'
  | 'basics'
  | 'school_university'
  | 'practiced'
  | 'small_projects';

export type StudiedTopic = ConceptId | 'none';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  educationLevel: EducationLevel;
  educationalBackground?: EducationalBackground;
  otherBackground?: string;
  programmingExperience?: ProgrammingExperience;
  previouslyStudiedTopics?: StudiedTopic[];
  schoolGrade?: string;
  universityName?: string;
  faculty?: string;
  academicYear?: string;
  major?: string;
}

export type LearningPace = 'standard' | 'extended' | 'untimed';

export interface AccessibilityPreferences {
  highContrast: boolean;
  fontSize: 'normal' | 'large' | 'xlarge';
  screenReaderSupport: boolean;
  captions: boolean;
  keyboardNavigation: boolean;
  dyslexiaFriendlyFont: boolean;
  textSpacing: boolean;
  simplifiedInstructions: boolean;
  reducedAnimations: boolean;
  // Phase 4: Sensory & Focus Accessibility
  focusMode: boolean;
  backgroundAnimations: boolean;
  decorativeParticles: boolean;
  ambientGlow: boolean;
  nonEssentialMotion: boolean;
  // Phase 5: Cognitive & Learning Accessibility
  stepByStepMode: boolean;
  repeatableExplanations: boolean;
  learningPace: LearningPace;
  // Built-in Voice Reader
  voiceReaderEnabled: boolean;
  voiceReaderAutoAnnounce: boolean;
  voiceReaderLang: string;
  voiceReaderRate: number;
  voiceReaderVoiceName: string;
}

export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  highContrast: false,
  fontSize: 'normal',
  screenReaderSupport: false,
  captions: true,
  keyboardNavigation: true,
  dyslexiaFriendlyFont: false,
  textSpacing: false,
  simplifiedInstructions: false,
  reducedAnimations: false,
  focusMode: false,
  backgroundAnimations: true,
  decorativeParticles: true,
  ambientGlow: true,
  nonEssentialMotion: true,
  stepByStepMode: false,
  repeatableExplanations: true,
  learningPace: 'standard',
  voiceReaderEnabled: false,
  voiceReaderAutoAnnounce: false,
  voiceReaderLang: 'en-US',
  voiceReaderRate: 1.0,
  voiceReaderVoiceName: '',
};

export type LaunchStage =
  | 'LOADING'
  | 'BYTE_REVEAL'
  | 'TITLE_REVEAL'
  | 'READY';

export type AnimationPreference = 'full' | 'reduced';

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  masterVolume?: number;
  sfxVolume: number;
  musicVolume: number;
  animationPreference: AnimationPreference;
}

export type ConceptId = 'variables' | 'conditions' | 'loops' | 'functions';

export type ChallengeDifficulty = 1 | 2 | 3;

export type LevelState =
  | 'locked'
  | 'unlocked'
  | 'current'
  | 'recommended'
  | 'completed';

export type PlacementQuestionType =
  | 'predict-output'
  | 'identify-error'
  | 'multiple-choice'
  | 'logic-problem';

export interface PlacementOption {
  id: string;
  label: string;
  simplifiedLabel?: string;
  errorCategory?: string;
}

export type PlacementDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface PlacementQuestion {
  id: string;
  concept: ConceptId;
  difficulty?: PlacementDifficulty;
  type: PlacementQuestionType;
  isDedicatedTracingErrorQuestion?: boolean;
  title: string;
  prompt: string;
  simplifiedPrompt?: string;
  codeSnippet?: string;
  options: PlacementOption[];
  correctOptionId: string;
  explanation: string;
  simplifiedExplanation?: string;
}

export interface PlacementAnswerRecord {
  questionId: string;
  concept: ConceptId;
  difficulty?: PlacementDifficulty;
  isTracingError?: boolean;
  selectedOptionId: string;
  isCorrect: boolean;
  errorCategory?: string;
}

export interface PlacementResult {
  completedAt: string;
  overallScore: number;
  placementLevel?: 'Beginner' | 'Intermediate' | 'Advanced';
  conceptScores: Record<ConceptId, number>;
  unattemptedConcepts?: ConceptId[];
  codeTracingScore?: number | null;
  evidenceConfidence?: 'high' | 'moderate' | 'conservative';
  strongestConcepts: ConceptId[];
  weakestConcepts: ConceptId[];
  recommendedStartingDifficulty: 'Foundations' | 'Intermediate' | 'Accelerated';
  recommendedStartingLevel: number;
  recommendedWorldId: number;
  recommendedLearningPath: string;
  answers: PlacementAnswerRecord[];
}

export interface WorldConfig {
  id: number;
  code: string;
  name: string;
  topic: ConceptId;
  topicLabel: string;
  levelRange: [number, number];
  description: string;
  simplifiedDescription?: string;
}

export interface MazeLevel {
  id: number;
  worldId: number;
  topic: ConceptId;
  title: string;
  summary: string;
  simplifiedSummary?: string;
  position: [number, number, number];
}

export interface ChallengeOption {
  id: string;
  label: string;
  simplifiedLabel?: string;
  errorCategory?: string;
}

export interface AdaptiveChallenge {
  id: string;
  levelId: number;
  concept: ConceptId;
  difficulty: ChallengeDifficulty;
  interactionType: 'choice' | 'code-input';
  questionTypeLabel: string;
  title: string;
  prompt: string;
  simplifiedPrompt?: string;
  scenario?: string;
  simplifiedScenario?: string;
  taskDescription?: string;
  simplifiedTaskDescription?: string;
  requirements?: string[];
  expectedBehavior?: string;
  successCondition?: string;
  distractors?: string[];
  codeSnippet: string;
  options?: ChallengeOption[];
  expectedAnswer: string;
  acceptableAnswers?: string[];
  defaultErrorCategory: string;
  fallbackClues: [string, string, string];
  simplifiedFallbackClues?: [string, string, string];
}

export interface MisconceptionReport {
  predictedClass:
    | 'Variable Misconception'
    | 'Condition Misconception'
    | 'Loop Misconception'
    | 'Function Misconception';
  confidence: number;
  severity: 'low' | 'moderate' | 'high';
  engineMode: 'rule-based-fallback';
  modelStatus: string;
  patternSummary: string;
  recommendedAction: string;
}

export interface ChallengeAttemptRecord {
  id: string;
  timestamp: string;
  levelId: number;
  challengeId: string;
  concept: ConceptId;
  difficulty: ChallengeDifficulty;
  submittedAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  errorCategory?: string;
  detectedMisconception?: string;
  masteryAfter: number;
  overallMasteryAfter: number;
}

export interface StudentState {
  hasCompletedPlacement: boolean;
  placementResult: PlacementResult | null;
  conceptMastery: Record<ConceptId, number>;
  conceptDifficulty: Record<ConceptId, ChallengeDifficulty>;
  completedLevelIds: number[];
  unlockedLevelIds: number[];
  currentLevelId: number;
  recommendedLevelIds: number[];
  adaptiveNotice: string | null;
  attemptsHistory: ChallengeAttemptRecord[];
  consecutiveFailures: Record<ConceptId, number>;
  consecutiveSuccesses: Record<ConceptId, number>;
  misconceptionCounts: Record<string, number>;
}

