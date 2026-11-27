import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        mudra: {
          indigo: '#3730A3',
          indigoLight: '#4F46E5',
          indigoSoft: '#EEF2FF',
          surface: '#F8FAFC',
          surfaceDark: '#0F172A',
          cardDark: '#1E293B',
        },
      },
      minHeight: {
        dvh: '100dvh',
      },
      height: {
        dvh: '100dvh',
      },
    },
  },
  plugins: [],
};

export default config;
