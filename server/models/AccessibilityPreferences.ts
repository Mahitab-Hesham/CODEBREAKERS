import mongoose, { Schema, Document } from 'mongoose';

export interface IAccessibilityPreferences extends Document {
  userId: mongoose.Types.ObjectId;
  highContrast: boolean;
  fontSize: 'normal' | 'large' | 'xlarge';
  screenReaderSupport: boolean;
  captions: boolean;
  keyboardNavigation: boolean;
  dyslexiaFriendlyFont: boolean;
  textSpacing: boolean;
  simplifiedInstructions: boolean;
  reducedAnimations: boolean;
  focusMode: boolean;
  backgroundAnimations: boolean;
  decorativeParticles: boolean;
  ambientGlow: boolean;
  nonEssentialMotion: boolean;
  stepByStepMode: boolean;
  repeatableExplanations: boolean;
  learningPace: 'standard' | 'extended' | 'untimed';
  updatedAt: Date;
}

const AccessibilityPreferencesSchema = new Schema<IAccessibilityPreferences>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  highContrast: { type: Boolean, default: false },
  fontSize: { type: String, enum: ['normal', 'large', 'xlarge'], default: 'normal' },
  screenReaderSupport: { type: Boolean, default: false },
  captions: { type: Boolean, default: true },
  keyboardNavigation: { type: Boolean, default: true },
  dyslexiaFriendlyFont: { type: Boolean, default: false },
  textSpacing: { type: Boolean, default: false },
  simplifiedInstructions: { type: Boolean, default: false },
  reducedAnimations: { type: Boolean, default: false },
  focusMode: { type: Boolean, default: false },
  backgroundAnimations: { type: Boolean, default: true },
  decorativeParticles: { type: Boolean, default: true },
  ambientGlow: { type: Boolean, default: true },
  nonEssentialMotion: { type: Boolean, default: true },
  stepByStepMode: { type: Boolean, default: false },
  repeatableExplanations: { type: Boolean, default: true },
  learningPace: { type: String, enum: ['standard', 'extended', 'untimed'], default: 'standard' },
  updatedAt: { type: Date, default: Date.now },
});

export const AccessibilityPreferences =
  mongoose.models.AccessibilityPreferences ||
  mongoose.model<IAccessibilityPreferences>(
    'AccessibilityPreferences',
    AccessibilityPreferencesSchema
  );
