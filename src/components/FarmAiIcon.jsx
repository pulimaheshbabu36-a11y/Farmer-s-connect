import React from 'react';

/**
 * Custom Farming / Agriculture emblem for the AI Website Guide:
 * Morning harvest sun + growing paddy/crop sprout leaves + soil furrow arc.
 */
export default function FarmAiIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Golden sunrise behind crop sprout */}
      <circle cx="17.5" cy="6.5" r="2.6" fill="#FBBF24" />
      <path
        d="M17.5 2.3V3.2M21.7 6.5H20.8M20.4 3.6L19.7 4.3"
        stroke="#FDE68A"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Central crop stem */}
      <path
        d="M11 19V9.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Left lush green leaf */}
      <path
        d="M11 13.5C7 13.5 4.5 11 4.5 7.5C8 7.5 10.6 9.8 11 13.5Z"
        fill="#86EFAC"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Right lush leaf / wheat blade */}
      <path
        d="M11 11.2C14.8 11.2 17.5 9 17.5 5.6C14 5.6 11.4 7.8 11 11.2Z"
        fill="#FDE047"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Ploughed fertile soil ridge */}
      <path
        d="M4 19.5C6.8 18.1 14.5 18.1 19 19.5"
        stroke="#FCD34D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
