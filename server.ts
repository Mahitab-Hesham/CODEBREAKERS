import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  connectDB,
  getLastDbError,
  isDatabaseConfigured,
  pool,
  sanitizeDbError,
} from "./server/db.ts";

import { apiRouter } from "./server/routes/api.ts";

import {
  analyzeMisconception,
  type ConceptKey,
} from "./server/misconceptionService.ts";

import {
  checkGeminiAvailability,
  generateByteTutorHint,
  getStudentDailyQuota,
  getTutorDiagnosticsSnapshot,
  inspectAlternativeFreeModels,
  resolveStudentBucketKey,
  TutorServiceError,
} from "./server/tutorService.ts";

import { extractOptionalUserId } from "./server/middleware/auth.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_CONCEPTS = new Set<ConceptKey>([
  "variables",
  "conditions",
  "loops",
  "functions",
]);

// ============================================
// Express Application
// ============================================

const app = express();

const port = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";
const isVercel = process.env.VERCEL === "1";

app.set("trust proxy", 1);
app.use(express.json({ limit: "64kb" }));

// Initialize Supabase connection once
const dbReady = connectDB();

// Wait for database initialization before handling requests
app.use(async (_req: Request, _res: Response, next) => {
  try {
    await dbReady;
    next();
  } catch (error) {
    next(error);
  }
});

// ============================================
// API Routes
// ============================================

// Authentication, Profile, Accessibility, Progress
app.use("/api", apiRouter);

// ============================================
// Health & Integration Readiness
// ============================================

app.get("/api/health", async (_req: Request, res: Response) => {
  const geminiKey = process.env.GEMINI_API_KEY;

  let isDbConnected = false;
  let selectOnePassed = false;
  let databaseName: string | null = null;
  let dbUser: string | null = null;
  let dbError: string | null = getLastDbError();

  if (pool) {
    try {
      const client = await pool.connect();

      try {
        const pingRes = await client.query<{ ok: number }>(
          "SELECT 1 AS ok",
        );

        selectOnePassed = pingRes.rows[0]?.ok === 1;

        const infoRes = await client.query<{
          database_name: string;
          db_user: string;
        }>(
          "SELECT current_database() AS database_name, current_user AS db_user",
        );

        databaseName = infoRes.rows[0]?.database_name ?? null;
        dbUser = infoRes.rows[0]?.db_user ?? null;

        isDbConnected = selectOnePassed;
        dbError = null;
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      isDbConnected = false;
      selectOnePassed = false;
      dbError = sanitizeDbError(err);
    }
  }

  const tutorDiagnostics = getTutorDiagnosticsSnapshot();

  res.json({
    status: "ok",
    serverStatus: "healthy",
    backendStatus: "online",

    databaseConnection: {
      isConnected: isDbConnected,
      selectOnePassed,
      databaseName,
      dbUser,
      provider: "supabase-postgresql",
      ...(dbError ? { error: dbError } : {}),
    },

    geminiConfigured: Boolean(
      geminiKey && geminiKey !== "MY_GEMINI_API_KEY",
    ),

    geminiAvailability: tutorDiagnostics,
    databaseConfigured: isDatabaseConfigured(),
    mlMode: "rule-based-fallback",
  });
});

// ============================================
// AI Tutor Diagnostics
// ============================================

app.get("/api/tutor/diagnostics", async (req: Request, res: Response) => {
  const shouldProbe =
    req.query.probe === "1" || req.query.probe === "true";

  const includeModels =
    req.query.models === "1" || req.query.models === "true";

  const userId = extractOptionalUserId(req);

  const studentKey = resolveStudentBucketKey(userId, req.ip);

  const studentQuota = getStudentDailyQuota(studentKey);

  const snapshot = shouldProbe
    ? await checkGeminiAvailability(true)
    : getTutorDiagnosticsSnapshot();

  const alternativeModels = includeModels
    ? await inspectAlternativeFreeModels()
    : undefined;

  let databaseConnected = false;

  if (pool) {
    try {
      const client = await pool.connect();

      try {
        const pingRes = await client.query<{ ok: number }>(
          "SELECT 1 AS ok",
        );

        databaseConnected = pingRes.rows[0]?.ok === 1;
      } finally {
        client.release();
      }
    } catch {
      databaseConnected = false;
    }
  }

  res.json({
    backendStatus: "online",
    databaseConnected,
    databaseConfigured: isDatabaseConfigured(),
    gemini: snapshot,
    studentQuota,
    ...(alternativeModels ? { alternativeModels } : {}),
  });
});

// ============================================
// Misconception Detection
// ============================================

app.post(
  "/api/misconception/analyze",
  (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;

    if (!body || typeof body !== "object") {
      res.status(400).json({
        error: "Invalid request body.",
      });
      return;
    }

    const concept = String(body.concept ?? "") as ConceptKey;

    const errorCategory = String(
      body.errorCategory ?? "syntax_or_logic",
    ).slice(0, 64);

    const repeatedErrors = Number(body.repeatedErrors ?? 0);
    const attempts = Number(body.attempts ?? 1);
    const previousPerformance = Number(
      body.previousPerformance ?? 50,
    );

    if (!VALID_CONCEPTS.has(concept)) {
      res.status(400).json({
        error: "Unsupported programming concept.",
      });
      return;
    }

    if (
      !Number.isFinite(repeatedErrors) ||
      !Number.isFinite(attempts) ||
      !Number.isFinite(previousPerformance)
    ) {
      res.status(400).json({
        error: "Numeric feature values are required.",
      });
      return;
    }

    const prediction = analyzeMisconception({
      concept,
      errorCategory,

      repeatedErrors: Math.max(
        0,
        Math.min(50, repeatedErrors),
      ),

      attempts: Math.max(
        1,
        Math.min(50, attempts),
      ),

      previousPerformance: Math.max(
        0,
        Math.min(100, previousPerformance),
      ),
    });

    res.json(prediction);
  },
);

// ============================================
// Byte AI Programming Tutor
// ============================================

app.post("/api/tutor/hint", async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | null;

  if (!body || typeof body !== "object") {
    res.status(400).json({
      error: "Invalid request body.",
    });
    return;
  }

  const concept = String(body.concept ?? "") as ConceptKey;

  const hintLevelNum = Number(body.hintLevel ?? 1);

  const studentAnswer = String(body.studentAnswer ?? "")
    .trim()
    .slice(0, 500);

  const expectedAnswer = String(body.expectedAnswer ?? "")
    .trim()
    .slice(0, 500);

  const questionPrompt = String(body.questionPrompt ?? "")
    .trim()
    .slice(0, 1000);

  const codeSnippet = String(body.codeSnippet ?? "").slice(0, 1500);

  const learningLevel = Number(body.learningLevel ?? 1);

  const detectedMisconception =
    typeof body.detectedMisconception === "string"
      ? body.detectedMisconception.slice(0, 120)
      : undefined;

  const previousMistakes = Array.isArray(body.previousMistakes)
    ? body.previousMistakes
        .filter(
          (item): item is string => typeof item === "string",
        )
        .slice(-5)
        .map((item) => item.slice(0, 200))
    : [];

  if (!VALID_CONCEPTS.has(concept)) {
    res.status(400).json({
      error: "Invalid programming concept.",
    });
    return;
  }

  if (
    hintLevelNum !== 1 &&
    hintLevelNum !== 2 &&
    hintLevelNum !== 3
  ) {
    res.status(400).json({
      error: "hintLevel must be 1, 2, or 3.",
    });
    return;
  }

  if (!questionPrompt || !expectedAnswer) {
    res.status(400).json({
      error: "questionPrompt and expectedAnswer are required.",
    });
    return;
  }

  const wantsStream =
    req.headers.accept?.includes("text/event-stream") ||
    req.query.stream === "1";

  const userId = extractOptionalUserId(req);

  const studentKey = resolveStudentBucketKey(userId, req.ip);

  const tutorPayload = {
    studentAnswer: studentAnswer || "(no answer submitted yet)",
    expectedAnswer,
    concept,
    questionPrompt,
    codeSnippet,
    hintLevel: hintLevelNum as 1 | 2 | 3,
    previousMistakes,
    learningLevel: Number.isFinite(learningLevel)
      ? learningLevel
      : 1,
    detectedMisconception,
    studentKey,
  };

  const resolveAiStatus = (category: string): string => {
    if (category === "unconfigured") {
      return "AI_UNCONFIGURED";
    }

    if (category === "student_daily_limit") {
      return "DAILY_LIMIT_REACHED";
    }

    return "AI_TEMPORARILY_UNAVAILABLE";
  };

  // Streaming response
  if (wantsStream) {
    res.setHeader(
      "Content-Type",
      "text/event-stream; charset=utf-8",
    );

    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");

    res.flushHeaders();

    let clientDisconnected = false;

    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    const sendEvent = (event: string, data: unknown) => {
      if (clientDisconnected || res.writableEnded) return;

      res.write(
        `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
      );
    };

    try {
      const hintResult = await generateByteTutorHint(
        tutorPayload,
        (partial) => {
          sendEvent("chunk", {
            ...partial,
            source: "gemini",
          });
        },
      );

      sendEvent("done", hintResult);
    } catch (err: unknown) {
      if (err instanceof TutorServiceError) {
        sendEvent("error", {
          error: err.message,
          aiStatus: resolveAiStatus(err.errorCategory),
          errorCategory: err.errorCategory,
          retryable: err.retryable,
          durationMs: err.durationMs,
          model: err.model,
          studentQuota: err.studentQuota,
        });
      } else {
        sendEvent("error", {
          error: "Byte AI Tutor is temporarily unavailable.",
          aiStatus: "AI_TEMPORARILY_UNAVAILABLE",
          errorCategory: "unknown",
          retryable: true,
        });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }

    return;
  }

  // Normal JSON response
  try {
    const hintResult = await generateByteTutorHint(tutorPayload);

    res.json(hintResult);
  } catch (err: unknown) {
    if (err instanceof TutorServiceError) {
      res.status(err.statusCode).json({
        error: err.message,
        aiStatus: resolveAiStatus(err.errorCategory),
        errorCategory: err.errorCategory,
        retryable: err.retryable,
        durationMs: err.durationMs,
        model: err.model,
        studentQuota: err.studentQuota,
      });

      return;
    }

    const message =
      err instanceof Error
        ? err.message
        : "Failed to contact Byte AI Tutor service.";

    res.status(502).json({
      error: message,
      aiStatus: "AI_TEMPORARILY_UNAVAILABLE",
      errorCategory: "unknown",
      retryable: true,
    });
  }
});

// ============================================
// Frontend & Local Development
// ============================================

async function startLocalServer() {
  // Local development with Vite
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: "custom",
    });

    app.use(vite.middlewares);

    app.use("*", async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(__dirname, "index.html");

        let html = fs.readFileSync(templatePath, "utf-8");

        html = await vite.transformIndexHtml(
          req.originalUrl,
          html,
        );

        res
          .status(200)
          .set({ "Content-Type": "text/html" })
          .end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    // Local production preview
    const publicDir = path.resolve(__dirname, "public");

    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(publicDir, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(
      `CODEBREAKERS server running on http://0.0.0.0:${port}`,
    );
  });
}

// Start local server only.
// Vercel handles the exported Express app automatically.
if (!isVercel) {
  void startLocalServer();
}

// ============================================
// Vercel Express Export
// ============================================
app.get("/", (_req, res) => {
  res.sendFile(path.resolve(process.cwd(), "public", "index.html"));
});
export default app;