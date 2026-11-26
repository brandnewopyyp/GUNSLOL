import { motion } from 'motion/react';

export function VoidLogo({ size = 24, showText = true }: { size?: number; showText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        whileHover={{ rotate: 12, scale: 1.05 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        aria-hidden="true"
      >
        <rect x="2" y="2" width="28" height="28" rx="8" fill="#141419" stroke="#26262E" strokeWidth="1.5" />
        <path
          d="M9.5 10.5L16 22.5L22.5 10.5"
          stroke="#9B87F5"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="11" r="2" fill="#F5F5F7" />
      </motion.svg>
      {showText && (
        <span className="font-semibold tracking-tight text-[#F5F5F7] text-lg whitespace-nowrap shrink-0">
          VOID<span className="text-[#9B87F5]">.LOL</span>
        </span>
      )}
    </span>
  );
}
