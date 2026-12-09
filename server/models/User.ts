import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  educationLevel: 'high_school' | 'university' | 'other';
  educationalBackground?: 'self_learner' | 'high_school' | 'university' | 'other';
  otherBackground?: string;
  programmingExperience?: 'never' | 'basics' | 'school_university' | 'practiced' | 'small_projects';
  previouslyStudiedTopics?: string[];
  schoolGrade?: string;
  universityName?: string;
  faculty?: string;
  academicYear?: string;
  major?: string;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  educationLevel: { type: String, enum: ['high_school', 'university', 'other'], required: true },
  educationalBackground: {
    type: String,
    enum: ['self_learner', 'high_school', 'university', 'other'],
  },
  otherBackground: { type: String, trim: true },
  programmingExperience: {
    type: String,
    enum: ['never', 'basics', 'school_university', 'practiced', 'small_projects'],
  },
  previouslyStudiedTopics: { type: [String], default: [] },
  schoolGrade: { type: String, trim: true },
  universityName: { type: String, trim: true },
  faculty: { type: String, trim: true },
  academicYear: { type: String, trim: true },
  major: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
