import React from 'react';

export function MudraLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#3730A3" />
      {/* Stylized hand-mudra glyph + subtle voice arc */}
      <path
        d="M14 27V15.5C14 14.4 14.9 13.5 16 13.5C17.1 13.5 18 14.4 18 15.5V21M18 19V11.5C18 10.4 18.9 9.5 20 9.5C21.1 9.5 22 10.4 22 11.5V20M22 20V13.5C22 12.4 22.9 11.5 24 11.5C25.1 11.5 26 12.4 26 13.5V23.5C26 27.6 23.2 30.5 19.4 30.5C16.2 30.5 13.8 28.4 12.6 25.4L11.2 21.8C10.8 20.8 11.3 19.6 12.3 19.2C13.3 18.8 14.4 19.3 14.8 20.3L16 23"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29.5 14C31.2 16 31.2 19 29.5 21"
        stroke="#A5B4FC"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
