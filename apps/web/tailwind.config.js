/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF8F5',
        surface: '#F3EFE9',
        elevated: '#FFFFFF',
        ink: {
          primary: '#181715',
          secondary: '#4A4640',
          muted: '#78726A',
        },
        border: {
          hairline: '#E6E0D6',
          strong: '#CFC6B8',
        },
        accent: {
          DEFAULT: '#B84A2F',
          hover: '#9E3C24',
          soft: '#FBF1EE',
        },
        sage: {
          DEFAULT: '#2A5C48',
          soft: '#EEF5F1',
        },
        ochre: {
          DEFAULT: '#A66D1B',
          star: '#C47F17',
          soft: '#FDF6EA',
        },
        crimson: {
          DEFAULT: '#A83232',
          soft: '#FDF0F0',
        },
      },
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(24, 23, 21, 0.04), 0 8px 24px -12px rgba(24, 23, 21, 0.08)',
        elevated: '0 4px 20px -4px rgba(24, 23, 21, 0.08), 0 1px 3px rgba(24, 23, 21, 0.04)',
      },
      borderRadius: {
        card: '10px',
      },
    },
  },
  plugins: [],
};
