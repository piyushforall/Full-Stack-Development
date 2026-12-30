/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'canvas': '#F5F0E9',
        'on-canvas': '#242522',
        'surface': '#FFFEFC',
        'on-surface': '#242522',
        'surface-soft': '#F0E9E1',
        'on-surface-soft': '#242522',
        'ink': '#242522',
        'ink-muted': '#6B6A63',
        'ink-subtle': '#76736C',
        'primary': '#B95728',
        'on-primary': '#FFFFFF',
        'primary-hover': '#99451F',
        'brand-soft': '#F4DED1',
        'on-brand-soft': '#843B27',
        'lost': '#F7D9CC',
        'on-lost': '#843B27',
        'found': '#DCE9D5',
        'on-found': '#294B32',
        'found-soft': '#EFF3EC',
        'lost-soft': '#F7EFE9',
        'focus': '#315F8A',
        'outline': '#E2D9CE',
      },
      borderRadius: {
        'sm': '8px',
        'DEFAULT': '16px',
        'md': '18px',
        'lg': '20px',
        'xl': '22px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '20px',
        'gutter-xl': '32px',
        'page-margin': '40px',
      },
      fontFamily: {
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'label': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      fontSize: {
        'headline-lg': ['28px', { lineHeight: '34px', letterSpacing: '-0.4px', fontWeight: '700' }],
        'headline-sm': ['20px', { lineHeight: '26px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-md': ['17px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'label-lg': ['14px', { lineHeight: '20px', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '18px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'body-sm': ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '180ms',
        'card-hover': '200ms',
        'surface-enter': '220ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'card-hover': '0ms',
        'surface-enter': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'card-hover': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
};

if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
