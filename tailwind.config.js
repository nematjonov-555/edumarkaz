export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        ink: '#050914',
        electric: '#1d6bff',
        sky: '#69b7ff',
        mint: '#59e3c4'
      },
      boxShadow: {
        glow: '0 0 60px rgba(29,107,255,.28)',
        soft: '0 22px 60px rgba(2,12,35,.14)'
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' }
        },
        pulseSoft: {
          '0%,100%': { opacity: '.45' },
          '50%': { opacity: '.8' }
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' }
        }
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        pulseSoft: 'pulseSoft 5s ease-in-out infinite',
        marquee: 'marquee 28s linear infinite'
      }
    }
  },
  plugins: []
}
