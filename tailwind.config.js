export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Nunito', 'Manrope', 'system-ui', 'sans-serif']
      },
      colors: {
        ink: '#050914',
        electric: '#1d6bff',
        sky: '#69b7ff',
        mint: '#59e3c4'
      },
      boxShadow: {
        glow: '0 14px 40px rgba(109,40,217,.28)',
        soft: '0 18px 36px rgba(76,29,149,.13), 0 6px 0 rgba(109,40,217,.09), inset 0 4px 0 rgba(255,255,255,.95)',
        clay: '0 20px 44px rgba(76,29,149,.16), 0 8px 0 rgba(109,40,217,.12), inset 0 4px 0 rgba(255,255,255,.95), inset 0 -6px 14px rgba(109,40,217,.07)',
        'clay-sm': '0 6px 0 rgba(76,29,149,.18), 0 10px 22px rgba(76,29,149,.16), inset 0 2px 0 rgba(255,255,255,.7)'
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
        },
        wobble: {
          '0%,100%': { transform: 'rotate(-2deg) translateY(0)' },
          '50%': { transform: 'rotate(2deg) translateY(-6px)' }
        }
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        pulseSoft: 'pulseSoft 5s ease-in-out infinite',
        marquee: 'marquee 28s linear infinite',
        wobble: 'wobble 5s ease-in-out infinite'
      }
    }
  },
  plugins: []
}
