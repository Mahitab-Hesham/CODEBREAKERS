import { useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Play,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import {
  getDisplayFirstName,
  useByteEmotion,
} from '../../context/ByteEmotionContext';
import { soundEngine } from '../../audio/soundEngine';
import type { GameScreen, UserProfile } from '../../types/game';

interface MainMenuProps {
  user?: UserProfile | null;
  reducedMotion: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  soundEnabled: boolean;
  sfxVolume?: number;
  hasCompletedPlacement: boolean;
  currentLevelId: number;
  onToggleSound: () => void;
  onChangeSfxVolume?: (volume: number) => void;
  onPlayGame: () => void;
  onNavigate: (screen: GameScreen) => void;
}

export function MainMenu({
  user,
  reducedMotion,
  ambientGlow = true,
  nonEssentialMotion = true,
  soundEnabled,
  sfxVolume = 0.85,
  hasCompletedPlacement,
  currentLevelId,
  onToggleSound,
  onChangeSfxVolume,
  onPlayGame,
  onNavigate,
}: MainMenuProps) {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const { message: byteMessage } = useByteEmotion();
  const displayName = getDisplayFirstName(user?.fullName);
  const calmMotion = reducedMotion || !nonEssentialMotion;

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (calmMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
    setParallax({ x: nx, y: ny });
  };

  const handlePointerLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const handleAction = (target: GameScreen) => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('click');
    onNavigate(target);
  };

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 flex min-h-screen w-full flex-col justify-between px-6 py-6 sm:px-10 lg:px-16 focus:outline-none"
    >
      {/* Minimal Top Bar: Quick Audio Mute Control */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-end gap-8">

        <div className="flex items-center gap-2.5">
          {onChangeSfxVolume && (
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-[#C5C8CE]/15 bg-[#1D2129]/85 px-3 py-2">
              <label
                htmlFor="menu-sfx-volume"
                className="text-[11px] font-medium text-[#C5C8CE]"
              >
                Vol
              </label>
              <input
                id="menu-sfx-volume"
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Sound effects volume"
                value={Math.round((soundEnabled ? sfxVolume : 0) * 100)}
                onChange={(e) => {
                  soundEngine.ensureMusicOnGesture();
                  onChangeSfxVolume(Number(e.target.value) / 100);
                }}
                className="h-1.5 w-20 cursor-pointer accent-[#0076AD]"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.ensureMusicOnGesture();
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#C5C8CE]/15 bg-[#1D2129]/85 px-3.5 py-2 text-xs font-medium text-[#C5C8CE] transition-colors hover:border-[#0076AD]/60 hover:text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#C5C8CE]" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Audio On' : 'Audio Muted'}</span>
          </button>
        </div>
      </header>

      {/* Main Centered Two-Column Game Hub */}
      <div className="mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 py-10 lg:grid-cols-12 lg:gap-16">
        {/* Left Column: Byte Mascot + Brand Identity */}
        <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
          <motion.div
            animate={
              calmMotion
                ? undefined
                : { x: parallax.x * 0.6, y: parallax.y * 0.6 }
            }
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className="mb-6"
          >
            <ByteMascot
              size="xl"
              floating={!calmMotion}
              reducedMotion={reducedMotion}
              ambientGlow={ambientGlow}
              nonEssentialMotion={nonEssentialMotion}
              showHalo={ambientGlow}
            />
          </motion.div>

          <h1
            className="cb-title-glow font-display text-4xl font-bold tracking-[0.12em] text-[#0076AD] sm:text-5xl lg:text-6xl"
            style={{
              textShadow: ambientGlow
                ? '0 0 26px rgba(0, 118, 173, 0.3)'
                : undefined,
              textWrap: 'balance',
            }}
          >
            CODEBREAKERS
          </h1>

          <p className="mt-2.5 text-base font-medium tracking-wide text-[#C5C8CE] sm:text-lg">
            Learn to Code.{' '}
            <span className="text-[#FFFFFF]">Dare to Decode.</span>
          </p>
        </div>

        {/* Right Column: Byte Welcome + Navigation Command Buttons */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/88 p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <p className="text-xs font-medium tracking-wider text-[#0076AD]">
              Byte&apos;s Transmission
            </p>
            <p className="mt-2 text-xl font-semibold leading-snug text-[#FFFFFF] sm:text-2xl">
              &ldquo;
              {byteMessage ??
                `Welcome, ${displayName}! Ready to begin your mission?`}
              &rdquo;
            </p>

            <nav
              aria-label="Main Menu Navigation"
              className="mt-8 flex flex-col gap-3.5"
            >
              {/* 1. PLAY GAME (Primary Action -> Placement or Coding Maze) */}
              <motion.button
                type="button"
                onClick={() => {
                  soundEngine.ensureMusicOnGesture();
                  soundEngine.play('start');
                  onPlayGame();
                }}
                onMouseEnter={() => soundEngine.play('hover')}
                whileHover={calmMotion ? undefined : { scale: 1.015, x: 4 }}
                whileTap={calmMotion ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.15 }}
                className="group flex min-h-14 w-full items-center justify-between rounded-xl bg-[#0076AD] px-6 py-4 text-left font-display text-base font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.35)] transition-colors hover:bg-[#0088C7] cursor-pointer"
              >
                <span className="flex items-center gap-3.5 whitespace-nowrap">
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  <span>
                    {hasCompletedPlacement
                      ? `CONTINUE MAZE (LEVEL ${currentLevelId})`
                      : 'PLAY GAME'}
                  </span>
                </span>
                <ChevronRight
                  className={`h-5 w-5 ${calmMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-1'}`}
                  aria-hidden="true"
                />
              </motion.button>

              {/* 2. PROGRESS REPORT */}
              <motion.button
                type="button"
                onClick={() => handleAction('PROGRESS_REPORT')}
                onMouseEnter={() => soundEngine.play('hover')}
                whileHover={calmMotion ? undefined : { scale: 1.015, x: 4 }}
                whileTap={calmMotion ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.15 }}
                className="group flex min-h-14 w-full items-center justify-between rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 px-6 py-4 text-left font-display text-base font-semibold tracking-wider text-[#FFFFFF] transition-colors hover:border-[#0076AD] hover:bg-[#171A20] cursor-pointer"
              >
                <span className="flex items-center gap-3.5 whitespace-nowrap">
                  <BarChart3
                    className="h-5 w-5 text-[#0076AD]"
                    aria-hidden="true"
                  />
                  <span>PROGRESS REPORT</span>
                </span>
                <ChevronRight
                  className={`h-5 w-5 text-[#C5C8CE] group-hover:text-[#FFFFFF] ${calmMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-1'}`}
                  aria-hidden="true"
                />
              </motion.button>

              {/* 3. HOW TO PLAY */}
              <motion.button
                type="button"
                onClick={() => handleAction('HOW_TO_PLAY')}
                onMouseEnter={() => soundEngine.play('hover')}
                whileHover={calmMotion ? undefined : { scale: 1.015, x: 4 }}
                whileTap={calmMotion ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.15 }}
                className="group flex min-h-14 w-full items-center justify-between rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 px-6 py-4 text-left font-display text-base font-semibold tracking-wider text-[#FFFFFF] transition-colors hover:border-[#0076AD] hover:bg-[#171A20] cursor-pointer"
              >
                <span className="flex items-center gap-3.5 whitespace-nowrap">
                  <BookOpen
                    className="h-5 w-5 text-[#0076AD]"
                    aria-hidden="true"
                  />
                  <span>HOW TO PLAY</span>
                </span>
                <ChevronRight
                  className={`h-5 w-5 text-[#C5C8CE] group-hover:text-[#FFFFFF] ${calmMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-1'}`}
                  aria-hidden="true"
                />
              </motion.button>

              {/* 4. SETTINGS */}
              <motion.button
                type="button"
                onClick={() => handleAction('SETTINGS')}
                onMouseEnter={() => soundEngine.play('hover')}
                whileHover={calmMotion ? undefined : { scale: 1.015, x: 4 }}
                whileTap={calmMotion ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.15 }}
                className="group flex min-h-14 w-full items-center justify-between rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 px-6 py-4 text-left font-display text-base font-semibold tracking-wider text-[#FFFFFF] transition-colors hover:border-[#0076AD] hover:bg-[#171A20] cursor-pointer"
              >
                <span className="flex items-center gap-3.5 whitespace-nowrap">
                  <SettingsIcon
                    className="h-5 w-5 text-[#0076AD]"
                    aria-hidden="true"
                  />
                  <span>SETTINGS</span>
                </span>
                <ChevronRight
                  className={`h-5 w-5 text-[#C5C8CE] group-hover:text-[#FFFFFF] ${calmMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-1'}`}
                  aria-hidden="true"
                />
              </motion.button>
            </nav>
          </div>
        </div>
      </div>

      {/* Quiet Footer */}
      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between text-xs text-[#C5C8CE]/70">
        <span>CODEBREAKERS Educational Programming Game</span>
        <span className="hidden sm:inline">Use Tab and Enter to navigate</span>
      </footer>
    </motion.main>
  );
}
