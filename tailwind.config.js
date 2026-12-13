/** @type {import('tailwindcss').Config} */
// Official ticketing palette: deep navy cab blue, rail blue, signal orange.
// Green/amber/red stay status-only. Extended with layered shadows, brand
// gradients and a spring easing so every page shares one premium system.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0d2c4b', navy2: '#081f36', navy3: '#123a63',
        railblue: '#1463a6', railblue2: '#0f4f87', railsky: '#3d8bc9',
        sky2: '#e7f0f8', sky3: '#d4e6f4',
        signal: '#d9511a', signal2: '#b93f0f', signal3: '#f2762e',
        signalsoft: '#fdeee6',
        ink: '#122636', muted: '#52687c', faint: '#7d93a7',
        line: '#d3dde6', line2: '#b4c6d4',
        surface2: '#f3f7fa', pagebg: '#e9eff4',
      },
      fontFamily: {
        sans: ['"Libre Franklin"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(8,31,54,.05), 0 12px 32px -8px rgba(13,44,75,.16), 0 32px 64px -32px rgba(13,44,75,.22)',
        cardsm: '0 1px 2px rgba(8,31,54,.05), 0 4px 16px -4px rgba(13,44,75,.12)',
        lift: '0 2px 4px rgba(8,31,54,.06), 0 20px 44px -12px rgba(13,44,75,.28), 0 40px 80px -40px rgba(13,44,75,.3)',
        glow: '0 8px 24px -6px rgba(217,81,26,.5)',
        glownavy: '0 8px 24px -8px rgba(13,44,75,.55)',
        insetline: 'inset 0 1px 0 rgba(255,255,255,.7)',
      },
      backgroundImage: {
        'gradient-navy': 'linear-gradient(135deg,#123a63 0%,#0d2c4b 48%,#081f36 100%)',
        'gradient-signal': 'linear-gradient(135deg,#f2762e 0%,#d9511a 55%,#b93f0f 100%)',
        'gradient-rail': 'linear-gradient(135deg,#3d8bc9 0%,#1463a6 55%,#0f4f87 100%)',
        'gradient-hero':
          'radial-gradient(720px 420px at 12% -10%, rgba(61,139,201,.5), transparent 62%),' +
          'radial-gradient(560px 380px at 88% 0%, rgba(242,118,46,.34), transparent 60%),' +
          'radial-gradient(900px 520px at 50% 115%, rgba(20,99,166,.4), transparent 65%),' +
          'linear-gradient(150deg,#123a63 0%,#0d2c4b 46%,#071a2e 100%)',
      },
      borderRadius: { '4xl': '2rem' },
      transitionTimingFunction: {
        spring: 'cubic-bezier(.22,1,.36,1)',
        snappy: 'cubic-bezier(.4,0,.2,1)',
      },
      letterSpacing: { widest2: '.14em' },
    },
  },
  plugins: [],
};
