/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Elysian [modelling] brand palette
        elysian: {
          bg:       '#0a0a0f',
          surface:  '#12121a',
          panel:    '#1a1a28',
          border:   '#2a2a3d',
          accent:   '#6c63ff',
          accent2:  '#ff6584',
          accent3:  '#43e97b',
          accent4:  '#f7971e',
          muted:    '#4a4a6a',
          text:     '#e2e2f0',
          subtext:  '#8888aa',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'slide-up': 'slideUp 0.2s ease-out',
        'fade-in': 'fadeIn 0.15s ease-out',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px #6c63ff44, 0 0 10px #6c63ff22' },
          '100%': { boxShadow: '0 0 20px #6c63ff88, 0 0 40px #6c63ff44' },
        },
        slideUp: {
          '0%': { transform: 'translateY(8px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
