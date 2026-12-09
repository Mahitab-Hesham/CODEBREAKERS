import { motion } from 'motion/react';
import { Database, Download, X } from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';

interface LocalStorageImportModalProps {
  reducedMotion: boolean;
  onImport: (importLocal: boolean) => void;
}

export function LocalStorageImportModal({ reducedMotion, onImport }: LocalStorageImportModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="relative w-full max-w-md rounded-2xl border border-[#0076AD]/40 bg-[#1D2129] p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.7)] text-center"
      >
        <div className="mx-auto mb-4 flex justify-center">
          <ByteMascot size="sm" floating={!reducedMotion} reducedMotion={reducedMotion} showHalo />
        </div>

        <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0076AD]/20 text-[#0076AD] mb-3">
          <Database className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
          Local Progress Detected
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#C5C8CE]">
          We found existing Codebreakers game progress saved locally on this browser. Would you like to import it into your secure account, or start fresh?
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('start');
              onImport(true);
            }}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-6 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Import Local Progress</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onImport(false);
            }}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Start Fresh</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
