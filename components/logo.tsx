// DecoyMail logo: an envelope with a fishing hook. Decorative, so always show the name next to it.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <rect x="4.5" y="19" width="55" height="40" rx="7" stroke="#F1F5F9" strokeWidth="5" />
      <path d="M8 23L15.8 28.6M56 23L48.2 28.6" stroke="#F1F5F9" strokeWidth="5" strokeLinecap="round" />
      {/* Gap in the envelope where the hook passes through (same colour as the page) */}
      <path d="M39.5 6.6V37" stroke="#020617" strokeWidth="11.7" />
      <path d="M39.5 10.2V43A8 8 0 0 1 23.5 43" stroke="#FB923C" strokeWidth="5.2" />
      <path d="M20.9 43.3V26L29.7 42H26.1V43.3Z" fill="#FB923C" />
      <circle cx="39.5" cy="6.6" r="3.6" stroke="#FB923C" strokeWidth="3.64" />
    </svg>
  );
}
