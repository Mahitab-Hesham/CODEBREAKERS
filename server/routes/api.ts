import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import net from 'net';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Pool, PoolClient } from 'pg';
import { pool } from '../db.ts';
import { authMiddleware, signToken, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

const VALID_EDUCATION_LEVELS = new Set(['high_school', 'university', 'other']);
const VALID_EDUCATIONAL_BACKGROUNDS = new Set([
  'self_learner',
  'high_school',
  'university',
  'other',
]);
const VALID_PROGRAMMING_EXPERIENCES = new Set([
  'never',
  'basics',
  'school_university',
  'practiced',
  'small_projects',
]);
const VALID_STUDIED_TOPICS = new Set([
  'variables',
  'conditions',
  'loops',
  'functions',
  'none',
]);
const VALID_FONT_SIZES = new Set(['normal', 'large', 'xlarge']);
const VALID_LEARNING_PACES = new Set(['standard', 'extended', 'untimed']);

let cachedHasRegistrationProfileColumns: boolean | null = null;

async function hasRegistrationProfileColumns(client: PoolClient): Promise<boolean> {
  if (cachedHasRegistrationProfileColumns === true) return true;
  try {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = 'users'
         AND column_name = 'educational_background'
       LIMIT 1`
    );
    const exists = res.rows.length > 0;
    if (exists) cachedHasRegistrationProfileColumns = true;
    return exists;
  } catch {
    return false;
  }
}

function mapBackgroundToLegacyEducationLevel(
  background: unknown,
  legacyLevel?: unknown
): 'high_school' | 'university' | 'other' {
  if (background === 'high_school') return 'high_school';
  if (background === 'university') return 'university';
  if (background === 'self_learner' || background === 'other') return 'other';
  const candidate = String(legacyLevel || '');
  if (VALID_EDUCATION_LEVELS.has(candidate)) {
    return candidate as 'high_school' | 'university' | 'other';
  }
  return 'other';
}

function sanitizeStudiedTopics(raw: unknown): string[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const filtered = Array.from(
    new Set(
      raw
        .map((item) => String(item).trim())
        .filter((item) => VALID_STUDIED_TOPICS.has(item))
    )
  );
  if (filtered.includes('none')) return ['none'];
  return filtered;
}

function formatUserResponseRow(user: any) {
  const topics = Array.isArray(user.previously_studied_topics)
    ? user.previously_studied_topics
    : [];
  const educationalBackground =
    user.educational_background ??
    (user.education_level === 'high_school' || user.education_level === 'university'
      ? user.education_level
      : 'other');

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    educationLevel: user.education_level,
    educationalBackground,
    otherBackground: user.other_background ?? undefined,
    programmingExperience: user.programming_experience ?? undefined,
    previouslyStudiedTopics: topics,
    schoolGrade: user.school_grade,
    universityName: user.university_name,
    faculty: user.faculty,
    academicYear: user.academic_year,
    major: user.major,
  };
}

interface ExtendedAccessibilityPayload {
  focusMode: boolean;
  backgroundAnimations: boolean;
  decorativeParticles: boolean;
  ambientGlow: boolean;
  nonEssentialMotion: boolean;
  stepByStepMode: boolean;
  repeatableExplanations: boolean;
  learningPace: 'standard' | 'extended' | 'untimed';
}

function resolveExtendedAccessibility(
  rawUpdates: Record<string, unknown>,
  storedExtended?: Record<string, unknown> | null
): ExtendedAccessibilityPayload {
  const base = storedExtended && typeof storedExtended === 'object' ? storedExtended : {};
  const pickBool = (key: keyof ExtendedAccessibilityPayload, defaultVal: boolean): boolean => {
    if (rawUpdates[key] !== undefined) return Boolean(rawUpdates[key]);
    if (base[key] !== undefined) return Boolean(base[key]);
    return defaultVal;
  };
  const candidatePace =
    rawUpdates.learningPace !== undefined
      ? String(rawUpdates.learningPace)
      : base.learningPace !== undefined
      ? String(base.learningPace)
      : 'standard';

  return {
    focusMode: pickBool('focusMode', false),
    backgroundAnimations: pickBool('backgroundAnimations', true),
    decorativeParticles: pickBool('decorativeParticles', true),
    ambientGlow: pickBool('ambientGlow', true),
    nonEssentialMotion: pickBool('nonEssentialMotion', true),
    stepByStepMode: pickBool('stepByStepMode', false),
    repeatableExplanations: pickBool('repeatableExplanations', true),
    learningPace: VALID_LEARNING_PACES.has(candidatePace)
      ? (candidatePace as 'standard' | 'extended' | 'untimed')
      : 'standard',
  };
}

function resolveRateLimitIp(req: Request): string {
  const candidate = req.ip || req.socket?.remoteAddress || '';
  return net.isIP(candidate) !== 0 ? candidate : '';
}

export function rateLimitKeyGenerator(req: Request): string {
  const ip = resolveRateLimitIp(req);
  return ip ? ipKeyGenerator(ip, 56) : 'unknown';
}

export function createAuthLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    validate: {
      forwardedHeader: false,
    },
    keyGenerator: rateLimitKeyGenerator,
    message: { error: 'Too many authentication attempts, please try again later.' },
  });
}

const authLimiter = createAuthLimiter();

function requirePool(res: Response): Pool | null {
  if (!pool) {
    res.status(503).json({
      error:
        'Database is not configured on the server. Please set DATABASE_URL in Settings > Secrets.',
    });
    return null;
  }
  return pool;
}

function toJsonbParam(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return JSON.stringify(value);
}

// Helper for running queries inside an authenticated transaction context
async function executeAsAuthenticatedUser<T>(
  activePool: Pool,
  userId: string,
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
    const data = await callback(client);
    await client.query('COMMIT');
    return data;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    client.release();
  }
}

// 1. REGISTER
router.post('/auth/register', authLimiter, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const {
      fullName,
      email,
      password,
      educationLevel,
      educationalBackground,
      otherBackground,
      programmingExperience,
      previouslyStudiedTopics,
      schoolGrade,
      universityName,
      faculty,
      academicYear,
      major,
    } = req.body || {};

    const resolvedBackground =
      educationalBackground !== undefined
        ? String(educationalBackground)
        : educationLevel !== undefined
        ? String(educationLevel)
        : undefined;

    if (!fullName || !email || !password || !resolvedBackground) {
      res.status(400).json({ error: 'Missing required registration fields.' });
      return;
    }

    if (
      educationalBackground !== undefined &&
      !VALID_EDUCATIONAL_BACKGROUNDS.has(String(educationalBackground))
    ) {
      res.status(400).json({ error: 'Invalid educational background.' });
      return;
    }

    const legacyEducationLevel = mapBackgroundToLegacyEducationLevel(
      educationalBackground,
      educationLevel
    );

    if (
      programmingExperience !== undefined &&
      programmingExperience !== null &&
      programmingExperience !== '' &&
      !VALID_PROGRAMMING_EXPERIENCES.has(String(programmingExperience))
    ) {
      res.status(400).json({ error: 'Invalid programming experience level.' });
      return;
    }

    const sanitizedOtherBg =
      resolvedBackground === 'other' && otherBackground
        ? String(otherBackground).trim().slice(0, 160)
        : null;
    const sanitizedExperience = programmingExperience
      ? String(programmingExperience)
      : null;
    const sanitizedTopics = sanitizeStudiedTopics(previouslyStudiedTopics) ?? [];

    if (String(password).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const client = await activePool.connect();
    const newUserId = crypto.randomUUID();
    let savedUser: any = null;

    try {
      await client.query('BEGIN');

      // Set login_email briefly inside transaction so RLS permits checking duplicate email
      await client.query("SELECT set_config('app.login_email', $1, true)", [normalizedEmail]);
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [
        normalizedEmail,
      ]);
      if (existing.rows.length > 0) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'An account with this email address already exists.' });
        return;
      }

      const passwordHash = await bcrypt.hash(String(password), 10);
      const supportsExtendedProfileCols = await hasRegistrationProfileColumns(client);

      // Clear login context and set registration context + backend-generated UUID for RLS
      await client.query("SELECT set_config('app.login_email', '', true)");
      await client.query("SELECT set_config('app.is_registering', 'true', true)");
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [newUserId]);

      const userResult = supportsExtendedProfileCols
        ? await client.query(
            `INSERT INTO users (id, full_name, email, password_hash, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14)
             RETURNING id, full_name, email, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major, created_at`,
            [
              newUserId,
              String(fullName).trim().slice(0, 100),
              normalizedEmail,
              passwordHash,
              legacyEducationLevel,
              VALID_EDUCATIONAL_BACKGROUNDS.has(resolvedBackground)
                ? resolvedBackground
                : legacyEducationLevel,
              sanitizedOtherBg,
              sanitizedExperience,
              JSON.stringify(sanitizedTopics),
              schoolGrade ? String(schoolGrade).trim().slice(0, 64) : null,
              universityName ? String(universityName).trim().slice(0, 128) : null,
              faculty ? String(faculty).trim().slice(0, 128) : null,
              academicYear ? String(academicYear).trim().slice(0, 64) : null,
              major ? String(major).trim().slice(0, 128) : null,
            ]
          )
        : await client.query(
            `INSERT INTO users (id, full_name, email, password_hash, education_level, school_grade, university_name, faculty, academic_year, major)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING id, full_name, email, education_level, school_grade, university_name, faculty, academic_year, major, created_at`,
            [
              newUserId,
              String(fullName).trim().slice(0, 100),
              normalizedEmail,
              passwordHash,
              legacyEducationLevel,
              schoolGrade ? String(schoolGrade).trim().slice(0, 64) : null,
              universityName ? String(universityName).trim().slice(0, 128) : null,
              faculty ? String(faculty).trim().slice(0, 128) : null,
              academicYear ? String(academicYear).trim().slice(0, 64) : null,
              major ? String(major).trim().slice(0, 128) : null,
            ]
          );

      savedUser = userResult.rows[0];

      await client.query(`INSERT INTO accessibility_preferences (user_id) VALUES ($1)`, [
        newUserId,
      ]);
      await client.query(`INSERT INTO student_progress (user_id) VALUES ($1)`, [newUserId]);

      await client.query('COMMIT');
    } catch (txErr: any) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback errors
      }
      if (txErr?.code === '23505') {
        res.status(409).json({ error: 'An account with this email address already exists.' });
        return;
      }
      throw txErr;
    } finally {
      client.release();
    }

    const actualId = savedUser.id;
    const token = signToken(actualId, normalizedEmail);

    res.status(201).json({
      token,
      user: {
        ...formatUserResponseRow({
          ...savedUser,
          educational_background:
            savedUser.educational_background ?? resolvedBackground,
          other_background: savedUser.other_background ?? sanitizedOtherBg,
          programming_experience:
            savedUser.programming_experience ?? sanitizedExperience,
          previously_studied_topics:
            savedUser.previously_studied_topics ?? sanitizedTopics,
        }),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Registration failed.' });
  }
});

// 2. LOGIN
router.post('/auth/login', authLimiter, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const client = await activePool.connect();

    let user: any = null;
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.login_email', $1, true)", [normalizedEmail]);

      const supportsExtendedProfileCols = await hasRegistrationProfileColumns(client);
      const result = supportsExtendedProfileCols
        ? await client.query(
            `SELECT id, full_name, email, password_hash, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE email = $1`,
            [normalizedEmail]
          )
        : await client.query(
            `SELECT id, full_name, email, password_hash, education_level, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE email = $1`,
            [normalizedEmail]
          );
      user = result.rows[0] || null;

      await client.query('COMMIT');
    } catch (txErr) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback errors
      }
      throw txErr;
    } finally {
      client.release();
    }

    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const matches = await bcrypt.compare(String(password), user.password_hash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const actualId = user.id;
    const token = signToken(actualId, normalizedEmail);

    res.json({
      token,
      user: formatUserResponseRow(user),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Login failed.' });
  }
});

// 3. LOGOUT
router.post('/auth/logout', (_req: AuthRequest, res: Response) => {
  res.json({ success: true, message: 'Logged out successfully.' });
});

// 4. FORGOT PASSWORD
router.post('/auth/forgot-password', authLimiter, async (req: AuthRequest, res: Response) => {
  const { email } = req.body || {};
  if (!email) {
    res.status(400).json({ error: 'Email is required.' });
    return;
  }
  res.json({
    success: true,
    message: 'If an account with that email exists, reset instructions have been sent.',
  });
});

// 5. GET /auth/me
router.get('/auth/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const user = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      const supportsExtendedProfileCols = await hasRegistrationProfileColumns(client);
      const result = supportsExtendedProfileCols
        ? await client.query(
            `SELECT id, full_name, email, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE id = $1`,
            [userId]
          )
        : await client.query(
            `SELECT id, full_name, email, education_level, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE id = $1`,
            [userId]
          );
      return result.rows[0] || null;
    });

    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json(formatUserResponseRow(user));
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to fetch current user.' });
  }
});

// 6. PROFILE ROUTES
router.get('/profile', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const user = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      const supportsExtendedProfileCols = await hasRegistrationProfileColumns(client);
      const result = supportsExtendedProfileCols
        ? await client.query(
            `SELECT id, full_name, email, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major, created_at 
             FROM users WHERE id = $1`,
            [userId]
          )
        : await client.query(
            `SELECT id, full_name, email, education_level, school_grade, university_name, faculty, academic_year, major, created_at 
             FROM users WHERE id = $1`,
            [userId]
          );
      return result.rows[0] || null;
    });

    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({
      _id: user.id,
      ...formatUserResponseRow(user),
      createdAt: user.created_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to get profile.' });
  }
});

router.put('/profile', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const updates = req.body || {};

    const fullName =
      updates.fullName !== undefined ? String(updates.fullName).trim().slice(0, 100) : undefined;
    const educationalBackground =
      updates.educationalBackground !== undefined
        ? String(updates.educationalBackground)
        : undefined;
    const educationLevel =
      updates.educationLevel !== undefined
        ? String(updates.educationLevel)
        : educationalBackground !== undefined
        ? mapBackgroundToLegacyEducationLevel(educationalBackground)
        : undefined;

    if (
      educationalBackground !== undefined &&
      !VALID_EDUCATIONAL_BACKGROUNDS.has(educationalBackground)
    ) {
      res.status(400).json({ error: 'Invalid educational background.' });
      return;
    }

    if (educationLevel !== undefined && !VALID_EDUCATION_LEVELS.has(educationLevel)) {
      res.status(400).json({ error: 'Invalid education level.' });
      return;
    }

    if (
      updates.programmingExperience !== undefined &&
      updates.programmingExperience !== null &&
      updates.programmingExperience !== '' &&
      !VALID_PROGRAMMING_EXPERIENCES.has(String(updates.programmingExperience))
    ) {
      res.status(400).json({ error: 'Invalid programming experience level.' });
      return;
    }

    if (fullName !== undefined && !fullName) {
      res.status(400).json({ error: 'Full name cannot be empty.' });
      return;
    }

    const otherBackground =
      updates.otherBackground !== undefined
        ? updates.otherBackground
          ? String(updates.otherBackground).trim().slice(0, 160)
          : null
        : undefined;
    const programmingExperience =
      updates.programmingExperience !== undefined
        ? updates.programmingExperience
          ? String(updates.programmingExperience)
          : null
        : undefined;
    const previouslyStudiedTopics = sanitizeStudiedTopics(updates.previouslyStudiedTopics);

    const schoolGrade =
      updates.schoolGrade !== undefined
        ? updates.schoolGrade
          ? String(updates.schoolGrade).trim().slice(0, 64)
          : null
        : undefined;
    const universityName =
      updates.universityName !== undefined
        ? updates.universityName
          ? String(updates.universityName).trim().slice(0, 128)
          : null
        : undefined;
    const faculty =
      updates.faculty !== undefined
        ? updates.faculty
          ? String(updates.faculty).trim().slice(0, 128)
          : null
        : undefined;
    const academicYear =
      updates.academicYear !== undefined
        ? updates.academicYear
          ? String(updates.academicYear).trim().slice(0, 64)
          : null
        : undefined;
    const major =
      updates.major !== undefined
        ? updates.major
          ? String(updates.major).trim().slice(0, 128)
          : null
        : undefined;

    const updatedUser = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      const supportsExtendedProfileCols = await hasRegistrationProfileColumns(client);
      const currentRes = supportsExtendedProfileCols
        ? await client.query(
            `SELECT id, full_name, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE id = $1`,
            [userId]
          )
        : await client.query(
            `SELECT id, full_name, education_level, school_grade, university_name, faculty, academic_year, major 
             FROM users WHERE id = $1`,
            [userId]
          );
      const current = currentRes.rows[0];
      if (!current) return null;

      const nextFullName = fullName !== undefined ? fullName : current.full_name;
      const nextEducationLevel =
        educationLevel !== undefined ? educationLevel : current.education_level;
      const nextSchoolGrade = schoolGrade !== undefined ? schoolGrade : current.school_grade;
      const nextUniversityName =
        universityName !== undefined ? universityName : current.university_name;
      const nextFaculty = faculty !== undefined ? faculty : current.faculty;
      const nextAcademicYear = academicYear !== undefined ? academicYear : current.academic_year;
      const nextMajor = major !== undefined ? major : current.major;

      if (supportsExtendedProfileCols) {
        const nextBackground =
          educationalBackground !== undefined
            ? educationalBackground
            : current.educational_background;
        const nextOtherBg =
          otherBackground !== undefined
            ? nextBackground === 'other'
              ? otherBackground
              : null
            : nextBackground === 'other'
            ? current.other_background
            : null;
        const nextExperience =
          programmingExperience !== undefined
            ? programmingExperience
            : current.programming_experience;
        const nextTopics =
          previouslyStudiedTopics !== undefined
            ? previouslyStudiedTopics
            : Array.isArray(current.previously_studied_topics)
            ? current.previously_studied_topics
            : [];

        const updateRes = await client.query(
          `UPDATE users 
           SET full_name = $1, education_level = $2, educational_background = $3, other_background = $4, programming_experience = $5, previously_studied_topics = $6::jsonb, school_grade = $7, university_name = $8, faculty = $9, academic_year = $10, major = $11
           WHERE id = $12
           RETURNING id, full_name, email, education_level, educational_background, other_background, programming_experience, previously_studied_topics, school_grade, university_name, faculty, academic_year, major, created_at`,
          [
            nextFullName,
            nextEducationLevel,
            nextBackground,
            nextOtherBg,
            nextExperience,
            JSON.stringify(nextTopics),
            nextSchoolGrade,
            nextUniversityName,
            nextFaculty,
            nextAcademicYear,
            nextMajor,
            userId,
          ]
        );
        return updateRes.rows[0];
      }

      const updateRes = await client.query(
        `UPDATE users 
         SET full_name = $1, education_level = $2, school_grade = $3, university_name = $4, faculty = $5, academic_year = $6, major = $7
         WHERE id = $8
         RETURNING id, full_name, email, education_level, school_grade, university_name, faculty, academic_year, major, created_at`,
        [
          nextFullName,
          nextEducationLevel,
          nextSchoolGrade,
          nextUniversityName,
          nextFaculty,
          nextAcademicYear,
          nextMajor,
          userId,
        ]
      );
      return updateRes.rows[0];
    });

    if (!updatedUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({
      _id: updatedUser.id,
      ...formatUserResponseRow(updatedUser),
      createdAt: updatedUser.created_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to update profile.' });
  }
});

// 7. ACCESSIBILITY PREFERENCES
router.get('/accessibility', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const prefs = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      const resQuery = await client.query(
        'SELECT * FROM accessibility_preferences WHERE user_id = $1',
        [userId]
      );
      if (resQuery.rows.length === 0) {
        await client.query("SELECT set_config('app.is_registering', 'true', true)");
        const insertRes = await client.query(
          'INSERT INTO accessibility_preferences (user_id) VALUES ($1) RETURNING *',
          [userId]
        );
        return insertRes.rows[0];
      }
      return resQuery.rows[0];
    });

    const extended = resolveExtendedAccessibility({}, prefs.extended_preferences);

    res.json({
      userId,
      highContrast: prefs.high_contrast,
      fontSize: prefs.font_size,
      screenReaderSupport: prefs.screen_reader_support,
      captions: prefs.captions,
      keyboardNavigation: prefs.keyboard_navigation,
      dyslexiaFriendlyFont: prefs.dyslexia_friendly_font,
      textSpacing: prefs.text_spacing,
      simplifiedInstructions: prefs.simplified_instructions,
      reducedAnimations: prefs.reduced_animations,
      ...extended,
      extendedStoragePending: !('extended_preferences' in prefs),
      updatedAt: prefs.updated_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to get accessibility preferences.' });
  }
});

router.put('/accessibility', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const updates = req.body || {};

    if (updates.fontSize !== undefined && !VALID_FONT_SIZES.has(String(updates.fontSize))) {
      res.status(400).json({ error: 'Invalid font size preference.' });
      return;
    }

    if (
      updates.learningPace !== undefined &&
      !VALID_LEARNING_PACES.has(String(updates.learningPace))
    ) {
      res.status(400).json({ error: 'Invalid learning pace preference.' });
      return;
    }

    const updated = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      let currentRes = await client.query(
        'SELECT * FROM accessibility_preferences WHERE user_id = $1',
        [userId]
      );
      if (currentRes.rows.length === 0) {
        await client.query("SELECT set_config('app.is_registering', 'true', true)");
        await client.query('INSERT INTO accessibility_preferences (user_id) VALUES ($1)', [
          userId,
        ]);
        currentRes = await client.query(
          'SELECT * FROM accessibility_preferences WHERE user_id = $1',
          [userId]
        );
      }
      const cur = currentRes.rows[0];

      const highContrast =
        updates.highContrast !== undefined ? Boolean(updates.highContrast) : cur.high_contrast;
      const fontSize = updates.fontSize !== undefined ? String(updates.fontSize) : cur.font_size;
      const screenReaderSupport =
        updates.screenReaderSupport !== undefined
          ? Boolean(updates.screenReaderSupport)
          : cur.screen_reader_support;
      const captions = updates.captions !== undefined ? Boolean(updates.captions) : cur.captions;
      const keyboardNavigation =
        updates.keyboardNavigation !== undefined
          ? Boolean(updates.keyboardNavigation)
          : cur.keyboard_navigation;
      const dyslexiaFriendlyFont =
        updates.dyslexiaFriendlyFont !== undefined
          ? Boolean(updates.dyslexiaFriendlyFont)
          : cur.dyslexia_friendly_font;
      const textSpacing =
        updates.textSpacing !== undefined ? Boolean(updates.textSpacing) : cur.text_spacing;
      const simplifiedInstructions =
        updates.simplifiedInstructions !== undefined
          ? Boolean(updates.simplifiedInstructions)
          : cur.simplified_instructions;
      const reducedAnimations =
        updates.reducedAnimations !== undefined
          ? Boolean(updates.reducedAnimations)
          : cur.reduced_animations;

      const hasExtendedColumn = 'extended_preferences' in cur;
      const nextExtended = resolveExtendedAccessibility(updates, cur.extended_preferences);

      if (hasExtendedColumn) {
        const updateRes = await client.query(
          `UPDATE accessibility_preferences 
           SET high_contrast = $1, font_size = $2, screen_reader_support = $3, captions = $4, keyboard_navigation = $5, dyslexia_friendly_font = $6, text_spacing = $7, simplified_instructions = $8, reduced_animations = $9, extended_preferences = $10::jsonb, updated_at = NOW()
           WHERE user_id = $11
           RETURNING *`,
          [
            highContrast,
            fontSize,
            screenReaderSupport,
            captions,
            keyboardNavigation,
            dyslexiaFriendlyFont,
            textSpacing,
            simplifiedInstructions,
            reducedAnimations,
            JSON.stringify(nextExtended),
            userId,
          ]
        );
        return { row: updateRes.rows[0], extended: nextExtended, extendedStoragePending: false };
      }

      const updateRes = await client.query(
        `UPDATE accessibility_preferences 
         SET high_contrast = $1, font_size = $2, screen_reader_support = $3, captions = $4, keyboard_navigation = $5, dyslexia_friendly_font = $6, text_spacing = $7, simplified_instructions = $8, reduced_animations = $9, updated_at = NOW()
         WHERE user_id = $10
         RETURNING *`,
        [
          highContrast,
          fontSize,
          screenReaderSupport,
          captions,
          keyboardNavigation,
          dyslexiaFriendlyFont,
          textSpacing,
          simplifiedInstructions,
          reducedAnimations,
          userId,
        ]
      );
      return { row: updateRes.rows[0], extended: nextExtended, extendedStoragePending: true };
    });

    res.json({
      userId,
      highContrast: updated.row.high_contrast,
      fontSize: updated.row.font_size,
      screenReaderSupport: updated.row.screen_reader_support,
      captions: updated.row.captions,
      keyboardNavigation: updated.row.keyboard_navigation,
      dyslexiaFriendlyFont: updated.row.dyslexia_friendly_font,
      textSpacing: updated.row.text_spacing,
      simplifiedInstructions: updated.row.simplified_instructions,
      reducedAnimations: updated.row.reduced_animations,
      ...updated.extended,
      extendedStoragePending: updated.extendedStoragePending,
      updatedAt: updated.row.updated_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to update accessibility preferences.' });
  }
});

// 8. STUDENT PROGRESS
router.get('/progress', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const prog = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      let resQuery = await client.query('SELECT * FROM student_progress WHERE user_id = $1', [
        userId,
      ]);
      if (resQuery.rows.length === 0) {
        await client.query("SELECT set_config('app.is_registering', 'true', true)");
        await client.query('INSERT INTO student_progress (user_id) VALUES ($1)', [userId]);
        resQuery = await client.query('SELECT * FROM student_progress WHERE user_id = $1', [
          userId,
        ]);
      }
      return resQuery.rows[0];
    });

    res.json({
      userId,
      hasCompletedPlacement: prog.has_completed_placement,
      placementResult: prog.placement_result,
      conceptMastery: prog.concept_mastery,
      conceptDifficulty: prog.concept_difficulty,
      completedLevelIds: prog.completed_level_ids,
      unlockedLevelIds: prog.unlocked_level_ids,
      currentLevelId: prog.current_level_id,
      recommendedLevelIds: prog.recommended_level_ids,
      adaptiveNotice: prog.adaptive_notice,
      attemptsHistory: prog.attempts_history,
      consecutiveFailures: prog.consecutive_failures,
      consecutiveSuccesses: prog.consecutive_successes,
      misconceptionCounts: prog.misconception_counts,
      updatedAt: prog.updated_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to get student progress.' });
  }
});

router.put('/progress', authMiddleware, async (req: AuthRequest, res: Response) => {
  const activePool = requirePool(res);
  if (!activePool) return;

  try {
    const userId = req.user?.userId;
    const updates = req.body || {};

    const updated = await executeAsAuthenticatedUser(activePool, userId!, async (client) => {
      let currentRes = await client.query('SELECT * FROM student_progress WHERE user_id = $1', [
        userId,
      ]);
      if (currentRes.rows.length === 0) {
        await client.query("SELECT set_config('app.is_registering', 'true', true)");
        await client.query('INSERT INTO student_progress (user_id) VALUES ($1)', [userId]);
        currentRes = await client.query('SELECT * FROM student_progress WHERE user_id = $1', [
          userId,
        ]);
      }
      const cur = currentRes.rows[0];

      const hasCompletedPlacement =
        updates.hasCompletedPlacement !== undefined
          ? Boolean(updates.hasCompletedPlacement)
          : cur.has_completed_placement;
      const placementResult =
        updates.placementResult !== undefined ? updates.placementResult : cur.placement_result;
      const conceptMastery =
        updates.conceptMastery !== undefined ? updates.conceptMastery : cur.concept_mastery;
      const conceptDifficulty =
        updates.conceptDifficulty !== undefined
          ? updates.conceptDifficulty
          : cur.concept_difficulty;
      const completedLevelIds =
        updates.completedLevelIds !== undefined
          ? updates.completedLevelIds
          : cur.completed_level_ids;
      const unlockedLevelIds =
        updates.unlockedLevelIds !== undefined
          ? updates.unlockedLevelIds
          : cur.unlocked_level_ids;
      const currentLevelId =
        updates.currentLevelId !== undefined && Number.isFinite(Number(updates.currentLevelId))
          ? Number(updates.currentLevelId)
          : cur.current_level_id;
      const recommendedLevelIds =
        updates.recommendedLevelIds !== undefined
          ? updates.recommendedLevelIds
          : cur.recommended_level_ids;
      const adaptiveNotice =
        updates.adaptiveNotice !== undefined ? updates.adaptiveNotice : cur.adaptive_notice;
      const attemptsHistory =
        updates.attemptsHistory !== undefined ? updates.attemptsHistory : cur.attempts_history;
      const consecutiveFailures =
        updates.consecutiveFailures !== undefined
          ? updates.consecutiveFailures
          : cur.consecutive_failures;
      const consecutiveSuccesses =
        updates.consecutiveSuccesses !== undefined
          ? updates.consecutiveSuccesses
          : cur.consecutive_successes;
      const misconceptionCounts =
        updates.misconceptionCounts !== undefined
          ? updates.misconceptionCounts
          : cur.misconception_counts;

      const updateRes = await client.query(
        `UPDATE student_progress 
         SET has_completed_placement = $1,
             placement_result = $2::jsonb,
             concept_mastery = $3::jsonb,
             concept_difficulty = $4::jsonb,
             completed_level_ids = $5::jsonb,
             unlocked_level_ids = $6::jsonb,
             current_level_id = $7,
             recommended_level_ids = $8::jsonb,
             adaptive_notice = $9,
             attempts_history = $10::jsonb,
             consecutive_failures = $11::jsonb,
             consecutive_successes = $12::jsonb,
             misconception_counts = $13::jsonb,
             updated_at = NOW()
         WHERE user_id = $14
         RETURNING *`,
        [
          hasCompletedPlacement,
          toJsonbParam(placementResult),
          toJsonbParam(conceptMastery),
          toJsonbParam(conceptDifficulty),
          toJsonbParam(completedLevelIds),
          toJsonbParam(unlockedLevelIds),
          currentLevelId,
          toJsonbParam(recommendedLevelIds),
          adaptiveNotice,
          toJsonbParam(attemptsHistory),
          toJsonbParam(consecutiveFailures),
          toJsonbParam(consecutiveSuccesses),
          toJsonbParam(misconceptionCounts),
          userId,
        ]
      );
      return updateRes.rows[0];
    });

    res.json({
      userId,
      hasCompletedPlacement: updated.has_completed_placement,
      placementResult: updated.placement_result,
      conceptMastery: updated.concept_mastery,
      conceptDifficulty: updated.concept_difficulty,
      completedLevelIds: updated.completed_level_ids,
      unlockedLevelIds: updated.unlocked_level_ids,
      currentLevelId: updated.current_level_id,
      recommendedLevelIds: updated.recommended_level_ids,
      adaptiveNotice: updated.adaptive_notice,
      attemptsHistory: updated.attempts_history,
      consecutiveFailures: updated.consecutive_failures,
      consecutiveSuccesses: updated.consecutive_successes,
      misconceptionCounts: updated.misconception_counts,
      updatedAt: updated.updated_at,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to update student progress.' });
  }
});

export const apiRouter = router;
