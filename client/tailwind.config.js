export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Space Grotesk', 'sans-serif'],
        sans: ['Inter', 'sans-serif']
      },
      colors: {
        void: '#05060b',
        surface: '#0d1020',
        neon: {
          blue: '#38bdf8',
          purple: '#a855f7',
          green: '#34d399',
          pink: '#f472b6'
        }
      },
      boxShadow: {
        glow: '0 0 30px -5px rgba(56, 189, 248, 0.35)',
        'glow-purple': '0 0 35px -5px rgba(168, 85, 247, 0.4)',
        'glow-green': '0 0 25px -5px rgba(52, 211, 153, 0.35)'
      },
      backgroundImage: {
        'neon-gradient': 'linear-gradient(135deg, #38bdf8 0%, #6366f1 50%, #a855f7 100%)',
        'subtle-grid': 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)'
      },
      keyframes: {
        float: { '0%, 100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-8px)' } },
        pulseGlow: { '0%, 100%': { opacity: '0.55' }, '50%': { opacity: '1' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        orbit: { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } }
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 3s ease-in-out infinite',
        shimmer: 'shimmer 3s linear infinite',
        orbit: 'orbit 18s linear infinite'
      }
    }
  },
  plugins: []
};
