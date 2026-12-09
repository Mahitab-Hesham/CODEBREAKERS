import { useState } from 'react';
import { motion } from 'motion/react';
import { ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';
import {
  deriveLegacyEducationLevel,
  EDUCATIONAL_BACKGROUND_OPTIONS,
  mergeWithLocalProfileContext,
  PREVIOUS_TOPIC_OPTIONS,
  PROGRAMMING_EXPERIENCE_OPTIONS,
  saveLocalProfileContext,
  toggleStudiedTopicSelection,
} from '../../data/registrationOptions';
import type {
  EducationalBackground,
  ProgrammingExperience,
  StudiedTopic,
  UserProfile,
} from '../../types/game';

interface AuthScreenProps {
  reducedMotion: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onAuthSuccess: (user: UserProfile, token: string, isNewRegistration: boolean) => void;
}

export function AuthScreen({
  reducedMotion,
  ambientGlow = true,
  nonEssentialMotion = true,
  onAuthSuccess,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [educationalBackground, setEducationalBackground] =
    useState<EducationalBackground>('university');
  const [otherBackground, setOtherBackground] = useState('');
  const [programmingExperience, setProgrammingExperience] = useState<
    ProgrammingExperience | ''
  >('');
  const [previouslyStudiedTopics, setPreviouslyStudiedTopics] = useState<
    StudiedTopic[]
  >([]);
  const [schoolGrade, setSchoolGrade] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [faculty, setFaculty] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [major, setMajor] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('click');

    if (mode === 'REGISTER') {
      if (!fullName.trim() || !email.trim() || !password || !educationalBackground) {
        setError('Please fill in all required fields.');
        return;
      }
      if (educationalBackground === 'other' && !otherBackground.trim()) {
        setError('Please specify your educational or learning background.');
        return;
      }
      if (!programmingExperience) {
        setError('Please select your previous programming experience.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }

      const derivedEducationLevel = deriveLegacyEducationLevel(educationalBackground);
      setLoading(true);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            password,
            educationLevel: derivedEducationLevel,
            educationalBackground,
            otherBackground:
              educationalBackground === 'other' ? otherBackground.trim() : undefined,
            programmingExperience,
            previouslyStudiedTopics,
            schoolGrade: educationalBackground === 'high_school' ? schoolGrade : undefined,
            universityName: educationalBackground === 'university' ? universityName : undefined,
            faculty: educationalBackground === 'university' ? faculty : undefined,
            academicYear: educationalBackground === 'university' ? academicYear : undefined,
            major: educationalBackground === 'university' ? major : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error ||
              'We could not create your account yet. Please check your details and try again.'
          );
        }

        const enrichedUser: UserProfile = {
          ...data.user,
          educationalBackground:
            data.user?.educationalBackground ?? educationalBackground,
          otherBackground:
            data.user?.otherBackground ??
            (educationalBackground === 'other' ? otherBackground.trim() : undefined),
          programmingExperience:
            data.user?.programmingExperience ?? programmingExperience,
          previouslyStudiedTopics:
            data.user?.previouslyStudiedTopics?.length > 0
              ? data.user.previouslyStudiedTopics
              : previouslyStudiedTopics,
        };
        saveLocalProfileContext(enrichedUser);

        if (rememberMe) {
          localStorage.setItem('codebreakers_token', data.token);
        }
        soundEngine.play('start');
        onAuthSuccess(enrichedUser, data.token, true);
      } catch (err: any) {
        setError(
          err.message ||
            'We could not create your account yet. Please check your details and try again.'
        );
      } finally {
        setLoading(false);
      }
    } else if (mode === 'LOGIN') {
      if (!email.trim() || !password) {
        setError('Please enter your email and password.');
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error ||
              'We could not match that email and password. Double-check your spelling or use Forgot Password.'
          );
        }

        if (rememberMe) {
          localStorage.setItem('codebreakers_token', data.token);
        }
        const mergedUser = mergeWithLocalProfileContext(data.user);
        soundEngine.play('start');
        onAuthSuccess(mergedUser, data.token, false);
      } catch (err: any) {
        setError(
          err.message ||
            'We could not sign you in right now. Double-check your details and try again.'
        );
      } finally {
        setLoading(false);
      }
    } else if (mode === 'FORGOT') {
      if (!email.trim()) {
        setError('Please enter your account email address.');
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error ||
              'We could not send reset instructions right now. Please try again.'
          );
        }
        setSuccessMsg(data.message || 'Password reset instructions sent if email exists.');
      } catch (err: any) {
        setError(
          err.message ||
            'We could not send reset instructions right now. Please double-check your email and try again.'
        );
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
      className="relative z-10 flex min-h-screen w-full items-center justify-center px-4 py-10 focus:outline-none"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/95 p-8 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
        {/* Header with Byte Mascot */}
        <div className="flex flex-col items-center text-center">
          <ByteMascot
            size="md"
            floating={!reducedMotion && nonEssentialMotion}
            reducedMotion={reducedMotion}
            showHalo={ambientGlow}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
          />
          <h1
            className="mt-4 font-display text-3xl font-bold tracking-[0.14em] text-[#0076AD]"
            style={ambientGlow ? { textShadow: '0 0 24px rgba(0, 118, 173, 0.4)' } : undefined}
          >
            CODEBREAKERS
          </h1>
          <p className="mt-1 text-sm font-medium text-[#C5C8CE]">
            Learn to Code. <span className="text-[#FFFFFF]">Dare to Decode.</span>
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setMode('LOGIN');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`min-h-10 rounded-lg text-xs font-bold tracking-wider transition-colors cursor-pointer ${
              mode === 'LOGIN' ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            SIGN IN
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setMode('REGISTER');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`min-h-10 rounded-lg text-xs font-bold tracking-wider transition-colors cursor-pointer ${
              mode === 'REGISTER' ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            REGISTER
          </button>
        </div>

        {/* Error / Success Banners */}
        {error && (
          <div role="alert" className="mt-5 rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}
        {successMsg && (
          <div role="status" className="mt-5 rounded-xl border border-[#0076AD]/40 bg-[#0076AD]/15 p-3 text-xs text-[#FFFFFF]">
            {successMsg}
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'REGISTER' && (
            <div>
              <label className="block text-xs font-semibold text-[#C5C8CE]">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Lovelace"
                className="mt-1.5 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#C5C8CE]">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="codebreaker@example.com"
              className="mt-1.5 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
            />
          </div>

          {mode !== 'FORGOT' && (
            <div>
              <label className="block text-xs font-semibold text-[#C5C8CE]">Password *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
              />
            </div>
          )}

          {mode === 'REGISTER' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#C5C8CE]">Confirm Password *</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                />
              </div>

              {/* Question A — Educational Background */}
              <fieldset className="space-y-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/65 p-4">
                <legend className="px-1 text-xs font-semibold text-[#FFFFFF]">
                  What best describes you? *
                </legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {EDUCATIONAL_BACKGROUND_OPTIONS.map((opt) => {
                    const checked = educationalBackground === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#0076AD] bg-[#0076AD]/18 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE] hover:border-[#0076AD]/55'
                        }`}
                      >
                        <input
                          type="radio"
                          name="educationalBackground"
                          value={opt.value}
                          checked={checked}
                          onChange={() => {
                            soundEngine.play('click');
                            setEducationalBackground(opt.value);
                          }}
                          className="accent-[#0076AD]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>

                {educationalBackground === 'other' && (
                  <div className="pt-2">
                    <label
                      htmlFor="register-other-background"
                      className="block text-[11px] font-semibold text-[#C5C8CE]"
                    >
                      Please specify your background *
                    </label>
                    <input
                      id="register-other-background"
                      type="text"
                      required
                      value={otherBackground}
                      onChange={(e) => setOtherBackground(e.target.value)}
                      placeholder="e.g. Coding bootcamp student, career switcher, middle schooler"
                      className="mt-1 w-full rounded-lg border border-[#C5C8CE]/25 bg-[#171A20] px-3 py-2 text-xs text-[#FFFFFF] focus:border-[#0076AD]"
                    />
                  </div>
                )}
              </fieldset>

              {educationalBackground === 'high_school' && (
                <div>
                  <label className="block text-xs font-semibold text-[#C5C8CE]">
                    School Grade / Year (Optional)
                  </label>
                  <input
                    type="text"
                    value={schoolGrade}
                    onChange={(e) => setSchoolGrade(e.target.value)}
                    placeholder="e.g. 11th Grade"
                    className="mt-1.5 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                  />
                </div>
              )}

              {educationalBackground === 'university' && (
                <div className="space-y-3 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20]/60 p-4">
                  <p className="text-xs font-bold text-[#0076AD]">
                    University Academic Profile (Optional)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-[#C5C8CE]">University Name</label>
                      <input
                        type="text"
                        value={universityName}
                        onChange={(e) => setUniversityName(e.target.value)}
                        placeholder="e.g. MIT"
                        className="mt-1 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-2 text-xs text-[#FFFFFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#C5C8CE]">Faculty / College</label>
                      <input
                        type="text"
                        value={faculty}
                        onChange={(e) => setFaculty(e.target.value)}
                        placeholder="e.g. Computer Science"
                        className="mt-1 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-2 text-xs text-[#FFFFFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#C5C8CE]">Academic Year</label>
                      <input
                        type="text"
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        placeholder="e.g. Sophomore"
                        className="mt-1 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-2 text-xs text-[#FFFFFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#C5C8CE]">Major / Department</label>
                      <input
                        type="text"
                        value={major}
                        onChange={(e) => setMajor(e.target.value)}
                        placeholder="e.g. Software Engineering"
                        className="mt-1 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-2 text-xs text-[#FFFFFF]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Question B — Previous Programming Experience */}
              <fieldset className="space-y-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/65 p-4">
                <legend className="px-1 text-xs font-semibold text-[#FFFFFF]">
                  Have you studied or practiced programming before? *
                </legend>
                <div className="space-y-2">
                  {PROGRAMMING_EXPERIENCE_OPTIONS.map((opt) => {
                    const checked = programmingExperience === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#0076AD] bg-[#0076AD]/18 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE] hover:border-[#0076AD]/55'
                        }`}
                      >
                        <input
                          type="radio"
                          name="programmingExperience"
                          value={opt.value}
                          checked={checked}
                          onChange={() => {
                            soundEngine.play('click');
                            setProgrammingExperience(opt.value);
                          }}
                          className="accent-[#0076AD]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Optional Topics Previously Studied */}
              <fieldset className="space-y-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/65 p-4">
                <legend className="px-1 text-xs font-semibold text-[#C5C8CE]">
                  Which concepts have you seen before? (Optional)
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PREVIOUS_TOPIC_OPTIONS.map((topicOpt) => {
                    const active = previouslyStudiedTopics.includes(topicOpt.value);
                    return (
                      <label
                        key={topicOpt.value}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#38BDF8] bg-[#0076AD]/25 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE] hover:border-[#0076AD]/55'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {
                            soundEngine.play('toggle');
                            setPreviouslyStudiedTopics((prev) =>
                              toggleStudiedTopicSelection(prev, topicOpt.value)
                            );
                          }}
                          className="rounded border-[#C5C8CE]/30 bg-[#171A20] text-[#0076AD]"
                        />
                        <span>{topicOpt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}

          {mode === 'LOGIN' && (
            <div className="flex items-center justify-between text-xs text-[#C5C8CE]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#C5C8CE]/30 bg-[#171A20] text-[#0076AD]"
                />
                <span>Remember Me</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setMode('FORGOT');
                  setError(null);
                }}
                className="text-[#0076AD] hover:underline"
              >
                Forgot Password?
              </button>
            </div>
          )}

          {mode === 'FORGOT' && (
            <div className="flex justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setError(null);
                }}
                className="text-[#0076AD] hover:underline"
              >
                &larr; Back to Sign In
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0076AD] py-3.5 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Processing...' : mode === 'REGISTER' ? 'CREATE ACCOUNT' : mode === 'LOGIN' ? 'SIGN IN' : 'SEND RESET INSTRUCTIONS'}
          </button>
        </form>
      </div>
    </motion.main>
  );
}
