import mongoose, { Schema, Document } from 'mongoose';

export interface IStudentProgress extends Document {
  userId: mongoose.Types.ObjectId;
  hasCompletedPlacement: boolean;
  placementResult: any;
  conceptMastery: {
    variables: number;
    conditions: number;
    loops: number;
    functions: number;
  };
  conceptDifficulty: {
    variables: number;
    conditions: number;
    loops: number;
    functions: number;
  };
  completedLevelIds: number[];
  unlockedLevelIds: number[];
  currentLevelId: number;
  recommendedLevelIds: number[];
  adaptiveNotice: string | null;
  attemptsHistory: any[];
  consecutiveFailures: {
    variables: number;
    conditions: number;
    loops: number;
    functions: number;
  };
  consecutiveSuccesses: {
    variables: number;
    conditions: number;
    loops: number;
    functions: number;
  };
  misconceptionCounts: Record<string, number>;
  updatedAt: Date;
}

const StudentProgressSchema = new Schema<IStudentProgress>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  hasCompletedPlacement: { type: Boolean, default: false },
  placementResult: { type: Schema.Types.Mixed, default: null },
  conceptMastery: {
    variables: { type: Number, default: 0 },
    conditions: { type: Number, default: 0 },
    loops: { type: Number, default: 0 },
    functions: { type: Number, default: 0 },
  },
  conceptDifficulty: {
    variables: { type: Number, default: 1 },
    conditions: { type: Number, default: 1 },
    loops: { type: Number, default: 1 },
    functions: { type: Number, default: 1 },
  },
  completedLevelIds: { type: [Number], default: [] },
  unlockedLevelIds: { type: [Number], default: [1] },
  currentLevelId: { type: Number, default: 1 },
  recommendedLevelIds: { type: [Number], default: [1] },
  adaptiveNotice: { type: String, default: null },
  attemptsHistory: { type: [Schema.Types.Mixed], default: [] } as any,
  consecutiveFailures: {
    variables: { type: Number, default: 0 },
    conditions: { type: Number, default: 0 },
    loops: { type: Number, default: 0 },
    functions: { type: Number, default: 0 },
  },
  consecutiveSuccesses: {
    variables: { type: Number, default: 0 },
    conditions: { type: Number, default: 0 },
    loops: { type: Number, default: 0 },
    functions: { type: Number, default: 0 },
  },
  misconceptionCounts: { type: Schema.Types.Mixed, default: {} },
  updatedAt: { type: Date, default: Date.now },
});

export const StudentProgress =
  mongoose.models.StudentProgress ||
  mongoose.model<IStudentProgress>('StudentProgress', StudentProgressSchema);
