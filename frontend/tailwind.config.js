/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canopy: {
          DEFAULT: '#163A2E',
          50: '#EEF4F1',
          100: '#D7E5DE',
          200: '#AFCBBD',
          300: '#7FA996',
          400: '#4F8570',
          500: '#2C6350',
          600: '#1F4D3D',
          700: '#163A2E',
          800: '#102B22',
          900: '#0B1F18',
        },
        mist: '#F3F6F4',
        line: '#DCE3DF',
        ink: '#14231C',
        body: '#3B4A43',
        muted: '#6B7A73',
        leaf: { DEFAULT: '#2F8F5B', soft: '#E4F2EA' },
        turmeric: { DEFAULT: '#E3A21A', soft: '#FDF3DC', deep: '#8A5A00' },
        danger: { DEFAULT: '#B42318', soft: '#FDECEA' },
        cat: {
          transport: '#3A6EA5',
          electricity: '#C8732B',
          food: '#3F8F5A',
          shopping: '#8A5A9E',
        },
      },
      fontFamily: {
        display: ['"Anek Latin"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Hanken Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        panel: '10px',
      },
      boxShadow: {
        pop: '0 12px 32px -12px rgba(20, 35, 28, 0.28)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'none' } },
        drift: { from: { transform: 'scale(1)' }, to: { transform: 'scale(1.08) translate3d(-1%, -1%, 0)' } },
        fill: { from: { width: '0%' }, to: { width: '100%' } },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        drift: 'drift 22s ease-in-out infinite alternate',
        fill: 'fill 6s linear forwards',
      },
    },
  },
  plugins: [],
};
