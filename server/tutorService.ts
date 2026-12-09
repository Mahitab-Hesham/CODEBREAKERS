import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export const TUTOR_MODEL = 'gemini-4-hydrogen';
const PER_ATTEMPT_TIMEOUT_MS = 6500;
const TOTAL_REQUEST_DEADLINE_MS = 12000;
const MAX_ATTEMPTS = 2; // initial attempt + 1 fast transient retry
const AVAILABILITY_CACHE_TTL_MS = 30000;

export type GeminiErrorCategory =
  | 'none'
  | 'unconfigured'
  | 'student_daily_limit'
  | 'rate_limit'
  | 'unavailable_503'
  | 'timeout'
  | 'auth_error'
  | 'model_not_found'
  | 'network_error'
  | 'bad_response'
  | 'unknown';

export type GeminiAvailabilityState =
  | 'online'
  | 'temporarily_unavailable'
  | 'unconfigured'
  | 'unknown';

export interface StudentQuotaStatus {
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  limitReached: boolean;
  resetAtUtc: string;
}

export interface TutorHintRequest {
  studentAnswer: string;
  expectedAnswer: string;
  concept: 'variables' | 'conditions' | 'loops' | 'functions';
  questionPrompt: string;
  codeSnippet: string;
  hintLevel: 1 | 2 | 3;
  previousMistakes: string[];
  learningLevel: number;
  detectedMisconception?: string;
  studentKey?: string;
}

export interface TutorHintResponse {
  whyIncorrect: string;
  hint: string;
  encouragement: string;
  hintLevel: 1 | 2 | 3;
  source: 'gemini';
  model: string;
  durationMs: number;
  cached: boolean;
  aiStatus: 'ONLINE';
  studentQuota: StudentQuotaStatus;
}

export interface TutorStreamChunk {
  whyIncorrect: string;
  hint: string;
  encouragement: string;
  hintLevel: 1 | 2 | 3;
}

export type QuotaConstraintCategory =
  | 'RPM'
  | 'TPM'
  | 'RPD'
  | 'BILLING_OR_ZERO_QUOTA'
  | 'MODEL_OR_PROJECT_QUOTA'
  | 'NONE'
  | 'UNKNOWN';

export interface SafeQuotaViolation {
  quotaMetric?: string;
  quotaId?: string;
  quotaValue?: string;
  quotaDimensions?: Record<string, string>;
}

export interface SafeQuotaDetails {
  httpStatus: number | null;
  rpcStatus: string | null;
  quotaCategory: QuotaConstraintCategory;
  retryDelay: string | null;
  sanitizedMessage: string | null;
  violations: SafeQuotaViolation[];
}

export interface ModelSupportCheck {
  configuredModel: string;
  supportedByKey: boolean | null;
  displayName?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  errorNote?: string;
}

export interface TutorDiagnosticsSnapshot {
  selectedModel: string;
  geminiConfigured: boolean;
  availabilityStatus: GeminiAvailabilityState;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  timeoutCount: number;
  cacheHits: number;
  dailyLimitBlocks: number;
  dailyLimitPerStudent: number;
  lastRequestDurationMs: number | null;
  averageDurationMs: number | null;
  lastErrorCategory: GeminiErrorCategory;
  lastQuotaDetails: SafeQuotaDetails | null;
  modelSupport: ModelSupportCheck | null;
  consecutiveFailures: number;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastCheckedAt: string | null;
}

export class TutorServiceError extends Error {
  readonly statusCode: number;
  readonly errorCategory: GeminiErrorCategory;
  readonly retryable: boolean;
  readonly durationMs: number;
  readonly model: string;
  readonly studentQuota?: StudentQuotaStatus;

  constructor(
    message: string,
    options: {
      statusCode: number;
      errorCategory: GeminiErrorCategory;
      retryable: boolean;
      durationMs: number;
      model: string;
      studentQuota?: StudentQuotaStatus;
    }
  ) {
    super(message);
    this.name = 'TutorServiceError';
    this.statusCode = options.statusCode;
    this.errorCategory = options.errorCategory;
    this.retryable = options.retryable;
    this.durationMs = options.durationMs;
    this.model = options.model;
    this.studentQuota = options.studentQuota;
  }
}

const HINT_LEVEL_GUIDANCE: Record<1 | 2 | 3, string> = {
  1: 'Tier 1 (Small Clue): Give 1-2 short sentences pointing to the specific line or value to re-check. Do not explain the full rule yet and NEVER reveal the answer.',
  2: 'Tier 2 (Concept): Explain the relevant programming concept in 2 short beginner-friendly sentences and why the student answer behaves differently. NEVER reveal the answer.',
  3: 'Tier 3 (Guided): Walk through the step-by-step trace up to the final deduction without stating the final answer or exact winning option.',
};

const SYSTEM_INSTRUCTION = [
  'You are Byte, a beginner-friendly coding tutor in CODEBREAKERS.',
  'RULES: 1) NEVER reveal the answer or winning option. 2) Keep total reply under 65 words.',
  '3) Output ONLY these 3 lines with no code fences:',
  'WHY: <1 short sentence explaining why the student answer differs>',
  'HINT: <1-2 short sentences matching the requested Tier>',
  'ENCOURAGE: <1 short encouraging sentence>',
].join('\n');

// Safe in-memory diagnostics (no API keys, tokens, passwords, or student PII)
const diagnosticsState = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  timeoutCount: 0,
  cacheHits: 0,
  dailyLimitBlocks: 0,
  totalSuccessDurationMs: 0,
  lastRequestDurationMs: null as number | null,
  lastErrorCategory: 'none' as GeminiErrorCategory,
  lastQuotaDetails: null as SafeQuotaDetails | null,
  modelSupport: null as ModelSupportCheck | null,
  availabilityStatus: 'unknown' as GeminiAvailabilityState,
  consecutiveFailures: 0,
  lastSuccessAt: null as string | null,
  lastErrorAt: null as string | null,
  lastCheckedAt: null as string | null,
  lastProbeTimestamp: 0,
  rateLimitResetAtMs: 0,
};

const HINT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const HINT_CACHE_MAX_ENTRIES = 250;
const serverHintCache = new Map<
  string,
  {
    value: Omit<TutorHintResponse, 'cached' | 'studentQuota' | 'durationMs'>;
    expiresAt: number;
  }
>();

interface DailyUsageEntry {
  dateUtc: string;
  used: number;
}

const studentDailyUsage = new Map<string, DailyUsageEntry>();

export function getDailyLimitPerStudent(): number {
  const raw = Number(process.env.GEMINI_DAILY_LIMIT_PER_STUDENT ?? 5);
  if (!Number.isFinite(raw) || raw < 1) return 5;
  return Math.min(50, Math.floor(raw));
}

function getCurrentUtcDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  );
  return next.toISOString();
}

/**
 * Produces a non-PII hashed bucket key per authenticated user or guest IP.
 */
export function resolveStudentBucketKey(
  userId: string | null,
  clientIp: string | undefined
): string {
  const raw = userId ? `user:${userId}` : `guest:${clientIp || 'anonymous'}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

export function getStudentDailyQuota(studentKey: string): StudentQuotaStatus {
  const dailyLimit = getDailyLimitPerStudent();
  const todayUtc = getCurrentUtcDateString();
  const entry = studentDailyUsage.get(studentKey);
  const usedToday = entry && entry.dateUtc === todayUtc ? entry.used : 0;

  return {
    dailyLimit,
    usedToday,
    remainingToday: Math.max(0, dailyLimit - usedToday),
    limitReached: usedToday >= dailyLimit,
    resetAtUtc: getNextUtcMidnightIso(),
  };
}

function incrementStudentDailyQuota(studentKey: string): StudentQuotaStatus {
  const todayUtc = getCurrentUtcDateString();
  const current = studentDailyUsage.get(studentKey);
  const nextUsed =
    current && current.dateUtc === todayUtc ? current.used + 1 : 1;

  // Prune stale dates if map grows
  if (studentDailyUsage.size > 5000) {
    for (const [k, v] of studentDailyUsage.entries()) {
      if (v.dateUtc !== todayUtc) studentDailyUsage.delete(k);
    }
  }

  studentDailyUsage.set(studentKey, { dateUtc: todayUtc, used: nextUsed });
  return getStudentDailyQuota(studentKey);
}

function buildHintCacheKey(req: TutorHintRequest): string {
  const normalizedAns = req.studentAnswer.trim().toLowerCase();
  return `${TUTOR_MODEL}|${req.concept}|${req.learningLevel}|${req.hintLevel}|${req.questionPrompt.slice(0, 200)}|${normalizedAns}`;
}

let cachedClient: GoogleGenAI | null = null;
let cachedKeyHash: string | null = null;

function isApiKeyConfigured(apiKey: string | undefined): apiKey is string {
  return Boolean(apiKey && apiKey.trim().length > 0 && apiKey !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!isApiKeyConfigured(apiKey)) {
    throw new TutorServiceError(
      'Gemini API key is not configured on the server.',
      {
        statusCode: 503,
        errorCategory: 'unconfigured',
        retryable: false,
        durationMs: 0,
        model: TUTOR_MODEL,
      }
    );
  }

  // Only recreate client if env key changed in memory (never log or store key plaintext)
  const fingerprint = `${apiKey.length}:${apiKey.slice(0, 4)}:${apiKey.slice(-2)}`;
  if (!cachedClient || cachedKeyHash !== fingerprint) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKeyHash = fingerprint;
  }

  return cachedClient;
}

function buildCompactPrompt(req: TutorHintRequest): string {
  const recentMistakes = req.previousMistakes
    .filter((m, idx, arr) => m.trim().length > 0 && arr.indexOf(m) === idx)
    .slice(-2);

  return [
    `Concept: ${req.concept} (L${req.learningLevel})`,
    `Tier: ${HINT_LEVEL_GUIDANCE[req.hintLevel]}`,
    req.detectedMisconception ? `Pattern: ${req.detectedMisconception}` : '',
    recentMistakes.length > 0 ? `Prior: ${recentMistakes.join(', ')}` : '',
    `Question: ${req.questionPrompt.slice(0, 260)}`,
    req.codeSnippet ? `Code:\n${req.codeSnippet.slice(0, 600)}` : '',
    `Student: "${req.studentAnswer.slice(0, 200)}"`,
    `Expected (DO NOT REVEAL): "${req.expectedAnswer.slice(0, 120)}"`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseStructuredTutorText(
  rawText: string,
  hintLevel: 1 | 2 | 3
): TutorStreamChunk {
  const cleaned = rawText.replace(/```[\s\S]*?```/g, (block) =>
    block.replace(/```\w*\n?/g, '').replace(/```/g, '')
  );

  const whyMatch = cleaned.match(/WHY:\s*([\s\S]*?)(?=\n(?:HINT|ENCOURAGE):|$)/i);
  const hintMatch = cleaned.match(/HINT:\s*([\s\S]*?)(?=\nENCOURAGE:|$)/i);
  const encMatch = cleaned.match(/ENCOURAGE:\s*([\s\S]*?)$/i);

  let whyIncorrect = whyMatch?.[1]?.trim() ?? '';
  let hint = hintMatch?.[1]?.trim() ?? '';
  let encouragement = encMatch?.[1]?.trim() ?? '';

  if (!whyIncorrect && !hint) {
    // Graceful fallback if model emitted plain sentences while streaming or completing
    hint = cleaned.trim();
  }

  return {
    whyIncorrect,
    hint,
    encouragement,
    hintLevel,
  };
}

function redactPotentialSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]')
    .slice(0, 600);
}

function classifyQuotaCategory(
  violations: SafeQuotaViolation[],
  message: string
): QuotaConstraintCategory {
  const joined = [
    message,
    ...violations.map((v) => `${v.quotaId ?? ''} ${v.quotaMetric ?? ''} ${v.quotaValue ?? ''}`),
  ]
    .join(' ')
    .toLowerCase();

  const hasZeroLimit =
    violations.some((v) => v.quotaValue === '0') ||
    joined.includes('limit: 0');

  if (hasZeroLimit) {
    return 'BILLING_OR_ZERO_QUOTA';
  }
  if (
    joined.includes('perday') ||
    joined.includes('per_day') ||
    joined.includes('rpd') ||
    joined.includes('requests_per_day') ||
    joined.includes('requests per day')
  ) {
    return 'RPD';
  }
  if (joined.includes('token') || joined.includes('tpm') || joined.includes('input_token')) {
    return 'TPM';
  }
  if (joined.includes('perminute') || joined.includes('per_minute') || joined.includes('rpm') || joined.includes('requests_per_minute')) {
    return 'RPM';
  }
  if (violations.length > 0 || joined.includes('quota')) {
    return 'MODEL_OR_PROJECT_QUOTA';
  }
  return 'UNKNOWN';
}

function extractSafeQuotaDetails(err: unknown): SafeQuotaDetails | null {
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  let parsedPayload: Record<string, unknown> | null = null;
  const jsonStart = rawMsg.indexOf('{');
  if (jsonStart >= 0) {
    try {
      parsedPayload = JSON.parse(rawMsg.slice(jsonStart)) as Record<string, unknown>;
    } catch {
      parsedPayload = null;
    }
  }

  const errorObj =
    parsedPayload && typeof parsedPayload.error === 'object' && parsedPayload.error !== null
      ? (parsedPayload.error as Record<string, unknown>)
      : parsedPayload;

  const httpStatus = Number.isFinite(statusProp)
    ? statusProp
    : typeof errorObj?.code === 'number'
    ? errorObj.code
    : null;
  const rpcStatus =
    typeof errorObj?.status === 'string' ? errorObj.status : null;
  const message =
    typeof errorObj?.message === 'string'
      ? redactPotentialSecrets(errorObj.message)
      : redactPotentialSecrets(rawMsg);

  const violations: SafeQuotaViolation[] = [];
  let retryDelay: string | null = null;

  const details = Array.isArray(errorObj?.details) ? errorObj.details : [];
  for (const item of details) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.retryDelay === 'string') {
      retryDelay = rec.retryDelay;
    }
    if (Array.isArray(rec.violations)) {
      for (const v of rec.violations) {
        if (!v || typeof v !== 'object') continue;
        const vr = v as Record<string, unknown>;
        const dims: Record<string, string> = {};
        if (vr.quotaDimensions && typeof vr.quotaDimensions === 'object') {
          for (const [k, val] of Object.entries(
            vr.quotaDimensions as Record<string, unknown>
          )) {
            if (typeof val === 'string' || typeof val === 'number') {
              dims[k] = String(val);
            }
          }
        }
        violations.push({
          quotaMetric:
            typeof vr.quotaMetric === 'string' ? vr.quotaMetric : undefined,
          quotaId: typeof vr.quotaId === 'string' ? vr.quotaId : undefined,
          quotaValue:
            typeof vr.quotaValue === 'string' || typeof vr.quotaValue === 'number'
              ? String(vr.quotaValue)
              : undefined,
          quotaDimensions: Object.keys(dims).length > 0 ? dims : undefined,
        });
      }
    }
  }

  if (httpStatus !== 429 && rpcStatus !== 'RESOURCE_EXHAUSTED' && violations.length === 0 && !message) {
    return null;
  }

  return {
    httpStatus,
    rpcStatus,
    quotaCategory: classifyQuotaCategory(violations, message),
    retryDelay,
    sanitizedMessage: message,
    violations,
  };
}

function classifyGeminiError(err: unknown): {
  category: GeminiErrorCategory;
  statusCode: number;
  retryable: boolean;
  userMessage: string;
  quotaDetails: SafeQuotaDetails | null;
} {
  const quotaDetails = extractSafeQuotaDetails(err);

  if (err instanceof TutorServiceError) {
    return {
      category: err.errorCategory,
      statusCode: err.statusCode,
      retryable: err.retryable,
      userMessage: err.message,
      quotaDetails,
    };
  }

  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMsg.toLowerCase();
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  if (lower.includes('timed out') || lower.includes('abort') || lower.includes('timeout')) {
    return {
      category: 'timeout',
      statusCode: 504,
      retryable: true,
      userMessage: 'Byte AI Tutor took too long to respond from Gemini.',
      quotaDetails,
    };
  }

  if (
    statusProp === 503 ||
    lower.includes('"code":503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      category: 'unavailable_503',
      statusCode: 503,
      retryable: true,
      userMessage: 'Gemini AI is temporarily experiencing high demand.',
      quotaDetails,
    };
  }

  if (
    statusProp === 429 ||
    lower.includes('"code":429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      category: 'rate_limit',
      statusCode: 429,
      // Do not hammer Gemini again 350ms later on 429; let local fallback handle it and recover after cooldown
      retryable: false,
      userMessage: 'Gemini AI is temporarily rate-limited. Using a local hint for now.',
      quotaDetails,
    };
  }

  if (
    statusProp === 401 ||
    statusProp === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key')
  ) {
    return {
      category: 'auth_error',
      statusCode: 503,
      retryable: false,
      userMessage: 'Gemini API authentication failed. Check GEMINI_API_KEY configuration.',
      quotaDetails,
    };
  }

  if (statusProp === 404 || lower.includes('not_found')) {
    return {
      category: 'model_not_found',
      statusCode: 502,
      retryable: false,
      userMessage: `Configured Gemini model (${TUTOR_MODEL}) was not found.`,
      quotaDetails,
    };
  }

  if (
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return {
      category: 'network_error',
      statusCode: 503,
      retryable: true,
      userMessage: 'Temporary network issue reaching Gemini AI.',
      quotaDetails,
    };
  }

  return {
    category: 'unknown',
    statusCode: 502,
    retryable: statusProp >= 500,
    userMessage: 'Gemini AI Tutor could not complete the request.',
    quotaDetails,
  };
}

async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;

  try {
    return await Promise.race([
      operation(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryDelayMs(retryDelay: string | null): number {
  if (!retryDelay) return 60_000;
  const seconds = Number.parseFloat(retryDelay.replace(/s$/i, ''));
  if (!Number.isFinite(seconds) || seconds <= 0) return 60_000;
  // Cap in-memory cooldown at 15 minutes so recovery checks can re-verify naturally
  return Math.min(15 * 60 * 1000, Math.max(10_000, Math.round(seconds * 1000)));
}

function recordSuccessMetrics(durationMs: number): void {
  const now = new Date().toISOString();
  diagnosticsState.totalRequests += 1;
  diagnosticsState.successfulRequests += 1;
  diagnosticsState.totalSuccessDurationMs += durationMs;
  diagnosticsState.lastRequestDurationMs = durationMs;
  diagnosticsState.lastErrorCategory = 'none';
  diagnosticsState.lastQuotaDetails = null;
  diagnosticsState.availabilityStatus = 'online';
  diagnosticsState.consecutiveFailures = 0;
  diagnosticsState.rateLimitResetAtMs = 0;
  diagnosticsState.lastSuccessAt = now;
  diagnosticsState.lastCheckedAt = now;
}

function recordFailureMetrics(
  category: GeminiErrorCategory,
  durationMs: number,
  quotaDetails: SafeQuotaDetails | null
): void {
  const now = new Date().toISOString();
  diagnosticsState.totalRequests += 1;
  diagnosticsState.failedRequests += 1;
  if (category === 'timeout') {
    diagnosticsState.timeoutCount += 1;
  }
  if (category === 'rate_limit') {
    diagnosticsState.rateLimitResetAtMs =
      Date.now() + parseRetryDelayMs(quotaDetails?.retryDelay ?? null);
  }
  diagnosticsState.lastRequestDurationMs = durationMs;
  diagnosticsState.lastErrorCategory = category;
  diagnosticsState.lastQuotaDetails = quotaDetails;
  diagnosticsState.availabilityStatus =
    category === 'unconfigured' ? 'unconfigured' : 'temporarily_unavailable';
  diagnosticsState.consecutiveFailures += 1;
  diagnosticsState.lastErrorAt = now;
  diagnosticsState.lastCheckedAt = now;
}

export function getTutorDiagnosticsSnapshot(): TutorDiagnosticsSnapshot {
  const configured = isApiKeyConfigured(process.env.GEMINI_API_KEY);
  const averageDurationMs =
    diagnosticsState.successfulRequests > 0
      ? Math.round(
          diagnosticsState.totalSuccessDurationMs /
            diagnosticsState.successfulRequests
        )
      : null;

  return {
    selectedModel: TUTOR_MODEL,
    geminiConfigured: configured,
    availabilityStatus: configured
      ? diagnosticsState.availabilityStatus
      : 'unconfigured',
    totalRequests: diagnosticsState.totalRequests,
    successfulRequests: diagnosticsState.successfulRequests,
    failedRequests: diagnosticsState.failedRequests,
    timeoutCount: diagnosticsState.timeoutCount,
    cacheHits: diagnosticsState.cacheHits,
    dailyLimitBlocks: diagnosticsState.dailyLimitBlocks,
    dailyLimitPerStudent: getDailyLimitPerStudent(),
    lastRequestDurationMs: diagnosticsState.lastRequestDurationMs,
    averageDurationMs,
    lastErrorCategory: configured ? diagnosticsState.lastErrorCategory : 'unconfigured',
    lastQuotaDetails: diagnosticsState.lastQuotaDetails,
    modelSupport: diagnosticsState.modelSupport,
    consecutiveFailures: diagnosticsState.consecutiveFailures,
    lastSuccessAt: diagnosticsState.lastSuccessAt,
    lastErrorAt: diagnosticsState.lastErrorAt,
    lastCheckedAt: diagnosticsState.lastCheckedAt,
  };
}

/**
 * Inspects candidate free-tier Gemini models using metadata-only API calls
 * (zero generateContent quota consumed). Never switches TUTOR_MODEL automatically.
 */
export async function inspectAlternativeFreeModels(): Promise<
  Array<{
    model: string;
    supportedByKey: boolean;
    displayName?: string;
    inputTokenLimit?: number;
    outputTokenLimit?: number;
    errorNote?: string;
  }>
> {
  const candidates = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  if (!isApiKeyConfigured(process.env.GEMINI_API_KEY)) {
    return candidates.map((model) => ({
      model,
      supportedByKey: false,
      errorNote: 'GEMINI_API_KEY is not configured.',
    }));
  }

  const ai = getGeminiClient();
  const results = await Promise.all(
    candidates.map(async (model) => {
      try {
        const meta = await withTimeout(() => ai.models.get({ model }), 4000);
        return {
          model,
          supportedByKey: true,
          displayName: meta.displayName,
          inputTokenLimit: meta.inputTokenLimit,
          outputTokenLimit: meta.outputTokenLimit,
        };
      } catch (err: unknown) {
        return {
          model,
          supportedByKey: false,
          errorNote:
            err instanceof Error
              ? redactPotentialSecrets(err.message)
              : 'Model metadata unavailable',
        };
      }
    })
  );

  return results;
}

/**
 * Safely checks whether Gemini API is reachable without wasting Free Tier quota.
 * Uses metadata-only verification unless forceProbe is true AND not in a 429 cooldown window.
 */
export async function checkGeminiAvailability(
  forceProbe = false
): Promise<TutorDiagnosticsSnapshot> {
  const configured = isApiKeyConfigured(process.env.GEMINI_API_KEY);
  if (!configured) {
    diagnosticsState.availabilityStatus = 'unconfigured';
    diagnosticsState.lastErrorCategory = 'unconfigured';
    diagnosticsState.lastCheckedAt = new Date().toISOString();
    return getTutorDiagnosticsSnapshot();
  }

  const nowMs = Date.now();
  // Never waste generateContent quota while inside a known 429 cooldown window
  if (
    diagnosticsState.lastErrorCategory === 'rate_limit' &&
    nowMs < diagnosticsState.rateLimitResetAtMs
  ) {
    return getTutorDiagnosticsSnapshot();
  }

  const cacheFresh =
    nowMs - diagnosticsState.lastProbeTimestamp < AVAILABILITY_CACHE_TTL_MS &&
    diagnosticsState.availabilityStatus !== 'unknown';

  if (cacheFresh && !(forceProbe && nowMs - diagnosticsState.lastProbeTimestamp >= 10000)) {
    return getTutorDiagnosticsSnapshot();
  }

  diagnosticsState.lastProbeTimestamp = nowMs;
  const startedAt = Date.now();

  try {
    const ai = getGeminiClient();

    // Metadata-only model verification (consumes 0 generateContent quota)
    try {
      const modelMeta = await withTimeout(
        () => ai.models.get({ model: TUTOR_MODEL }),
        4000
      );
      diagnosticsState.modelSupport = {
        configuredModel: TUTOR_MODEL,
        supportedByKey: true,
        displayName: modelMeta.displayName,
        inputTokenLimit: modelMeta.inputTokenLimit,
        outputTokenLimit: modelMeta.outputTokenLimit,
      };
    } catch (metaErr: unknown) {
      const metaMsg =
        metaErr instanceof Error ? redactPotentialSecrets(metaErr.message) : 'Metadata lookup failed';
      diagnosticsState.modelSupport = {
        configuredModel: TUTOR_MODEL,
        supportedByKey: false,
        errorNote: metaMsg,
      };
    }

    if (!forceProbe) {
      diagnosticsState.lastCheckedAt = new Date().toISOString();
      return getTutorDiagnosticsSnapshot();
    }

    await withTimeout(
      (signal) =>
        ai.models.generateContent({
          model: TUTOR_MODEL,
          contents: 'OK',
          config: {
            abortSignal: signal,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      5500
    );
    const durationMs = Date.now() - startedAt;
    diagnosticsState.availabilityStatus = 'online';
    diagnosticsState.lastErrorCategory = 'none';
    diagnosticsState.lastQuotaDetails = null;
    diagnosticsState.consecutiveFailures = 0;
    diagnosticsState.rateLimitResetAtMs = 0;
    diagnosticsState.lastRequestDurationMs = durationMs;
    diagnosticsState.lastSuccessAt = new Date().toISOString();
    diagnosticsState.lastCheckedAt = diagnosticsState.lastSuccessAt;
  } catch (err: unknown) {
    const classified = classifyGeminiError(err);
    diagnosticsState.availabilityStatus =
      classified.category === 'unconfigured'
        ? 'unconfigured'
        : 'temporarily_unavailable';
    diagnosticsState.lastErrorCategory = classified.category;
    diagnosticsState.lastQuotaDetails = classified.quotaDetails;
    if (classified.category === 'rate_limit') {
      diagnosticsState.rateLimitResetAtMs =
        Date.now() + parseRetryDelayMs(classified.quotaDetails?.retryDelay ?? null);
    }
    diagnosticsState.lastRequestDurationMs = Date.now() - startedAt;
    diagnosticsState.lastErrorAt = new Date().toISOString();
    diagnosticsState.lastCheckedAt = diagnosticsState.lastErrorAt;
  }

  return getTutorDiagnosticsSnapshot();
}

/**
 * Executes a Gemini hint call optimized for Free Tier:
 * 1. Serves cached responses first WITHOUT counting against student or project quota.
 * 2. Enforces per-student daily limit so one user cannot exhaust project RPD.
 * 3. Respects active 429 cooldowns without repeatedly retrying Gemini.
 */
export async function generateByteTutorHint(
  req: TutorHintRequest,
  onPartial?: (partial: TutorStreamChunk) => void
): Promise<TutorHintResponse> {
  const overallStart = Date.now();
  const studentKey = req.studentKey || 'guest-default';
  const cacheKey = buildHintCacheKey(req);

  // 1. Check cache FIRST — cached responses do NOT count as new Gemini requests
  const cachedEntry = serverHintCache.get(cacheKey);
  if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
    diagnosticsState.cacheHits += 1;
    const hitResponse: TutorHintResponse = {
      ...cachedEntry.value,
      durationMs: Date.now() - overallStart,
      cached: true,
      studentQuota: getStudentDailyQuota(studentKey),
    };
    if (onPartial) {
      onPartial({
        whyIncorrect: hitResponse.whyIncorrect,
        hint: hitResponse.hint,
        encouragement: hitResponse.encouragement,
        hintLevel: hitResponse.hintLevel,
      });
    }
    return hitResponse;
  }

  // 2. Enforce configurable per-student daily limit before hitting Gemini
  const currentQuota = getStudentDailyQuota(studentKey);
  if (currentQuota.limitReached) {
    diagnosticsState.dailyLimitBlocks += 1;
    throw new TutorServiceError(
      `You have reached today's limit of ${currentQuota.dailyLimit} live AI hints. Byte's smart local hints are ready to keep guiding you!`,
      {
        statusCode: 429,
        errorCategory: 'student_daily_limit',
        retryable: false,
        durationMs: Date.now() - overallStart,
        model: TUTOR_MODEL,
        studentQuota: currentQuota,
      }
    );
  }

  // 3. Respect active project-wide 429 cooldown (do not hammer Gemini repeatedly)
  if (
    diagnosticsState.lastErrorCategory === 'rate_limit' &&
    Date.now() < diagnosticsState.rateLimitResetAtMs
  ) {
    throw new TutorServiceError(
      'Gemini Free Tier daily quota is currently cooling down. Byte is using smart local hints for now.',
      {
        statusCode: 429,
        errorCategory: 'rate_limit',
        retryable: false,
        durationMs: Date.now() - overallStart,
        model: TUTOR_MODEL,
        studentQuota: currentQuota,
      }
    );
  }

  const ai = getGeminiClient();
  const prompt = buildCompactPrompt(req);

  let lastClassified = {
    category: 'unknown' as GeminiErrorCategory,
    statusCode: 502,
    retryable: false,
    userMessage: 'Gemini AI Tutor could not complete the request.',
    quotaDetails: null as SafeQuotaDetails | null,
  };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const elapsed = Date.now() - overallStart;
    const remainingBudget = TOTAL_REQUEST_DEADLINE_MS - elapsed;
    if (remainingBudget <= 1200) {
      break;
    }

    const attemptTimeout = Math.min(PER_ATTEMPT_TIMEOUT_MS, remainingBudget);

    try {
      let fullText = '';

      if (onPartial) {
        fullText = await withTimeout(async (signal) => {
          const stream = await ai.models.generateContentStream({
            model: TUTOR_MODEL,
            contents: prompt,
            config: {
              abortSignal: signal,
              systemInstruction: SYSTEM_INSTRUCTION,
              maxOutputTokens: 256,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });

          let acc = '';
          for await (const chunk of stream) {
            const delta = chunk.text ?? '';
            if (delta) {
              acc += delta;
              const partial = parseStructuredTutorText(acc, req.hintLevel);
              if (partial.whyIncorrect || partial.hint) {
                onPartial(partial);
              }
            }
          }
          return acc;
        }, attemptTimeout);
      } else {
        const response = await withTimeout(
          (signal) =>
            ai.models.generateContent({
              model: TUTOR_MODEL,
              contents: prompt,
              config: {
                abortSignal: signal,
                systemInstruction: SYSTEM_INSTRUCTION,
                maxOutputTokens: 256,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
          attemptTimeout
        );
        fullText = response.text ?? '';
      }

      const trimmed = fullText.trim();
      if (!trimmed) {
        throw new TutorServiceError(
          'Gemini returned an empty response.',
          {
            statusCode: 502,
            errorCategory: 'bad_response',
            retryable: true,
            durationMs: Date.now() - overallStart,
            model: TUTOR_MODEL,
          }
        );
      }

      const parsed = parseStructuredTutorText(trimmed, req.hintLevel);
      if (!parsed.hint && !parsed.whyIncorrect) {
        throw new TutorServiceError(
          'Gemini returned an unreadable hint format.',
          {
            statusCode: 502,
            errorCategory: 'bad_response',
            retryable: true,
            durationMs: Date.now() - overallStart,
            model: TUTOR_MODEL,
          }
        );
      }

      const durationMs = Date.now() - overallStart;
      recordSuccessMetrics(durationMs);
      const updatedQuota = incrementStudentDailyQuota(studentKey);

      const coreValue = {
        whyIncorrect: parsed.whyIncorrect,
        hint: parsed.hint || parsed.whyIncorrect,
        encouragement:
          parsed.encouragement ||
          'Keep tracing step by step — you are getting closer!',
        hintLevel: req.hintLevel,
        source: 'gemini' as const,
        model: TUTOR_MODEL,
        aiStatus: 'ONLINE' as const,
      };

      if (serverHintCache.size >= HINT_CACHE_MAX_ENTRIES) {
        const oldestKey = serverHintCache.keys().next().value;
        if (oldestKey) serverHintCache.delete(oldestKey);
      }
      serverHintCache.set(cacheKey, {
        value: coreValue,
        expiresAt: Date.now() + HINT_CACHE_TTL_MS,
      });

      return {
        ...coreValue,
        durationMs,
        cached: false,
        studentQuota: updatedQuota,
      };
    } catch (err: unknown) {
      lastClassified = classifyGeminiError(err);

      const canRetry =
        lastClassified.retryable &&
        attempt < MAX_ATTEMPTS &&
        Date.now() - overallStart < TOTAL_REQUEST_DEADLINE_MS - 1500;

      if (!canRetry) {
        break;
      }

      // Jittered exponential backoff: ~350ms after attempt 1
      const baseDelay = attempt === 1 ? 350 : 850;
      const jitter = Math.floor(Math.random() * 120);
      await sleep(baseDelay + jitter);
    }
  }

  const totalDurationMs = Date.now() - overallStart;
  recordFailureMetrics(
    lastClassified.category,
    totalDurationMs,
    lastClassified.quotaDetails
  );

  throw new TutorServiceError(lastClassified.userMessage, {
    statusCode: lastClassified.statusCode,
    errorCategory: lastClassified.category,
    retryable: lastClassified.retryable,
    durationMs: totalDurationMs,
    model: TUTOR_MODEL,
    studentQuota: getStudentDailyQuota(studentKey),
  });
}
