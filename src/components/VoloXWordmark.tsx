interface VoloXWordmarkProps {
  size?: 'sm' | 'lg';
}

export function VoloXWordmark({ size = 'lg' }: VoloXWordmarkProps) {
  const sizeClasses =
    size === 'lg'
      ? 'text-[44px] sm:text-[56px] tracking-[-0.03em]'
      : 'text-2xl tracking-[-0.025em]';

  return (
    <span
      className={`inline-flex items-baseline font-display font-semibold leading-none select-none ${sizeClasses}`}
      aria-label="VoloX"
    >
      <span className="text-[#4285F4]">V</span>
      <span className="text-[#EA4335]">o</span>
      <span className="text-[#FBBC05]">l</span>
      <span className="text-[#4285F4]">o</span>
      <span className="text-[#34A853]">X</span>
    </span>
  );
}
