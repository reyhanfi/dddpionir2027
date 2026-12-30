import React from 'react';

export const HeroScene: React.FC = () => (
  <svg
    className="hero-scene"
    viewBox="0 0 480 260"
    preserveAspectRatio="xMaxYMid slice"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="hs-moon" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="oklch(97% 0.06 100 / 0.95)" />
        <stop offset="0.55" stopColor="oklch(90% 0.11 96 / 0.55)" />
        <stop offset="1" stopColor="oklch(80% 0.1 96 / 0)" />
      </radialGradient>
      <linearGradient id="hs-beam" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="oklch(92% 0.13 94 / 0.5)" />
        <stop offset="1" stopColor="oklch(92% 0.13 94 / 0)" />
      </linearGradient>
      <linearGradient id="hs-screen" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="oklch(38% 0.06 168)" />
        <stop offset="1" stopColor="oklch(28% 0.05 168)" />
      </linearGradient>
      <linearGradient id="hs-ground" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="oklch(22% 0.058 162 / 0.9)" />
        <stop offset="1" stopColor="oklch(19% 0.05 162 / 0.98)" />
      </linearGradient>
    </defs>

    {/* bintang */}
    <g fill="oklch(100% 0 0 / 0.5)">
      <circle cx="34" cy="34" r="1.6" />
      <circle cx="76" cy="66" r="1.2" opacity="0.7" />
      <circle cx="132" cy="26" r="1.8" opacity="0.8" />
      <circle cx="182" cy="60" r="1.2" opacity="0.55" />
      <circle cx="236" cy="30" r="1.5" opacity="0.75" />
      <circle cx="296" cy="52" r="1.1" opacity="0.6" />
      <circle cx="344" cy="22" r="1.7" opacity="0.85" />
      <circle cx="448" cy="40" r="1.4" opacity="0.6" />
      <circle cx="462" cy="88" r="1.1" opacity="0.5" />
      <circle cx="108" cy="96" r="1.1" opacity="0.45" />
      <circle cx="264" cy="86" r="1" opacity="0.45" />
    </g>

    {/* bulan */}
    <circle cx="392" cy="62" r="62" fill="url(#hs-moon)" opacity="0.6" />
    <circle cx="392" cy="62" r="28" fill="oklch(94% 0.035 98)" />
    <circle cx="402" cy="54" r="22" fill="oklch(29% 0.055 166)" />
    <circle cx="376" cy="76" r="5" fill="oklch(86% 0.04 98 / 0.5)" />

    {/* tanah / bukit */}
    <path
      d="M0 222 C 90 210 170 218 250 214 C 330 210 400 216 480 208 V260 H0 Z"
      fill="url(#hs-ground)"
    />

    {/* lampu sorot di stand */}
    <g>
      <polygon points="96,132 186,168 164,228 86,178" fill="url(#hs-beam)" />
      <line x1="64" y1="152" x2="64" y2="224" stroke="oklch(86% 0.02 158 / 0.7)" strokeWidth="2" />
      <line x1="64" y1="224" x2="44" y2="236" stroke="oklch(86% 0.02 158 / 0.7)" strokeWidth="2" />
      <line x1="64" y1="224" x2="84" y2="236" stroke="oklch(86% 0.02 158 / 0.7)" strokeWidth="2" />
      <path
        d="M48 136 L86 126 L94 150 L56 162 Z"
        fill="oklch(88% 0.1 94 / 0.92)"
        stroke="oklch(97% 0.03 100 / 0.8)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M86 130 L94 150 L82 154 L76 134 Z" fill="oklch(76% 0.14 90 / 0.9)" />
    </g>

    {/* monitor editing */}
    <g>
      <rect x="142" y="132" width="118" height="72" rx="9" fill="url(#hs-screen)" stroke="oklch(88% 0.02 155 / 0.55)" strokeWidth="2" />
      <rect x="197" y="204" width="8" height="12" fill="oklch(84% 0.02 155 / 0.75)" />
      <rect x="180" y="214" width="42" height="5" rx="2.5" fill="oklch(84% 0.02 155 / 0.75)" />
      <polygon points="192,154 207,164 192,174" fill="oklch(97% 0.01 150 / 0.9)" />
      <line x1="152" y1="184" x2="250" y2="184" stroke="oklch(100% 0 0 / 0.2)" strokeWidth="2" strokeLinecap="round" />
      <rect x="152" y="188" width="26" height="7" rx="3" fill="oklch(72% 0.16 148)" />
      <rect x="181" y="188" width="17" height="7" rx="3" fill="oklch(80% 0.15 80)" />
      <rect x="201" y="188" width="12" height="7" rx="3" fill="oklch(72% 0.12 250)" />
      <circle cx="246" cy="143" r="2.4" fill="oklch(72% 0.16 148)" />
      <circle cx="238" cy="143" r="2.4" fill="oklch(100% 1 0 / 0.35)" />
    </g>

    {/* kamera di tripod */}
    <g>
      <line x1="310" y1="196" x2="278" y2="226" stroke="oklch(86% 0.02 158 / 0.75)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="310" y1="196" x2="342" y2="226" stroke="oklch(86% 0.02 158 / 0.75)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="310" y1="196" x2="310" y2="230" stroke="oklch(86% 0.02 158 / 0.5)" strokeWidth="2" strokeLinecap="round" />
      <rect x="280" y="158" width="62" height="38" rx="7" fill="oklch(88% 0.025 155)" />
      <rect x="290" y="150" width="24" height="10" rx="3" fill="oklch(88% 0.025 155)" />
      <rect x="318" y="150" width="14" height="9" rx="3" fill="oklch(78% 0.03 155)" />
      <circle cx="342" cy="178" r="14" fill="oklch(22% 0.03 165)" />
      <circle cx="342" cy="178" r="9" fill="oklch(48% 0.07 165)" />
      <circle cx="345" cy="174" r="3" fill="oklch(97% 0.01 150 / 0.8)" />
      <circle cx="291" cy="167" r="3" fill="oklch(64% 0.19 27)" />
    </g>

    {/* clapperboard */}
    <g transform="rotate(-7 436 186)">
      <rect x="408" y="172" width="62" height="46" rx="4" fill="oklch(27% 0.05 165)" stroke="oklch(88% 0.02 155 / 0.6)" strokeWidth="1.5" />
      <line x1="416" y1="188" x2="462" y2="188" stroke="oklch(100% 0 0 / 0.28)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="416" y1="198" x2="452" y2="198" stroke="oklch(100% 0 0 / 0.28)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="416" y1="208" x2="444" y2="208" stroke="oklch(100% 0 0 / 0.28)" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="406" y="158" width="66" height="13" rx="3" fill="oklch(92% 0.015 150)" />
      <path d="M414 158 L422 171 L430 171 L422 158 Z" fill="oklch(27% 0.05 165)" />
      <path d="M436 158 L444 171 L452 171 L444 158 Z" fill="oklch(27% 0.05 165)" />
      <path d="M458 158 L466 171 L474 171 L466 158 Z" fill="oklch(27% 0.05 165)" />
    </g>

    {/* kabel penghubung */}
    <path
      d="M248 206 C 264 214 272 214 288 212"
      stroke="oklch(72% 0.12 250 / 0.6)"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);
