interface VoloXMarkProps {
  className?: string;
}

export function VoloXMark({ className = 'w-6 h-6' }: VoloXMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 7L13.5 25L16.5 18.5L11.2 7H5Z"
        fill="currentColor"
      />
      <path
        d="M27 7L18.5 25H13.5L21.8 7H27Z"
        fill="#2563EB"
      />
      <path
        d="M19.5 19.5L23.8 25H27.5L21.5 17.2L19.5 19.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
