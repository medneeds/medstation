import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.5rem", lg: "2rem" },
      screens: {
        "2xl": "1320px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        ink: "hsl(var(--ink))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          hover: "hsl(var(--primary-hover))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        offer: {
          DEFAULT: "hsl(var(--offer))",
          foreground: "hsl(var(--offer-foreground))",
          muted: "hsl(var(--offer-muted))",
          border: "hsl(var(--offer-border))",
          accent: "hsl(var(--offer-accent))",
          "accent-foreground": "hsl(var(--offer-accent-foreground))",
          gold: "hsl(var(--offer-gold))",
          "gold-foreground": "hsl(var(--offer-gold-foreground))",
          hot: "hsl(var(--offer-hot))",
          vivid: "hsl(var(--offer-vivid))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        examinus: {
          DEFAULT: "hsl(var(--examinus))",
          foreground: "hsl(var(--examinus-foreground))",
        },
        "accent-warm": {
          DEFAULT: "hsl(var(--accent-warm))",
          foreground: "hsl(var(--accent-warm-foreground))",
        },
        hairline: "hsl(var(--hairline))",
        "surface-elevated": "hsl(var(--surface-elevated))",
      },
      fontFamily: {
        display: ['"Fraunces"', 'ui-serif', 'Georgia', 'serif'],
        sans: ['"Inter Tight"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        tightest: '-0.04em',
        mono: '0.12em',
      },
      backgroundImage: {
        "gradient-primary": "var(--gradient-primary)",
        "gradient-clinical": "var(--gradient-clinical)",
        "gradient-hero": "var(--gradient-hero)",
      },
      boxShadow: {
        medical: "var(--shadow-medical)",
        elevated: "var(--shadow-elevated)",
        critical: "var(--shadow-critical)",
        hairline: "0 0 0 1px hsl(var(--hairline))",
      },
      transitionTimingFunction: {
        precise: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
      transitionProperty: {
        smooth: "var(--transition-smooth)",
        fast: "var(--transition-fast)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 1px)",
        sm: "calc(var(--radius) - 2px)",
      },
      keyframes: {
        "robot-enter": {
          "0%": { opacity: "0", transform: "translateY(18px) scale(0.86)" },
          "55%": { opacity: "1", transform: "translateY(-5px) scale(1.03)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "robot-float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3%)" },
        },
        "robot-head": {
          "0%, 100%": { transform: "rotate(0deg)" },
          "18%": { transform: "rotate(-6deg) translateY(-1px)" },
          "34%": { transform: "rotate(-6deg) translateY(-1px)" },
          "50%": { transform: "rotate(0deg)" },
          "60%": { transform: "translateY(2px)" },
          "66%": { transform: "translateY(0)" },
          "80%": { transform: "rotate(5deg)" },
          "90%": { transform: "rotate(5deg)" },
        },
        "robot-type": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-1.5px)" },
        },
        "robot-ponder": {
          "0%, 100%": { transform: "rotate(0deg)" },
          "30%, 45%": { transform: "rotate(-2.5deg)" },
          "70%, 85%": { transform: "rotate(1.5deg)" },
        },
        "robot-step": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3px)" },
        },
        "robot-frame-a": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        "robot-frame-b": {
          "0%, 100%": { opacity: "0" },
          "50%": { opacity: "1" },
        },
        "robot-blink": {
          "0%, 40%, 47%, 86%, 89.5%, 93%, 100%": { transform: "scaleY(1)" },
          "43.5%, 87.5%, 91.5%": { transform: "scaleY(0.08)" },
        },
        "brand-sweep": {
          "0%": { transform: "translateX(-120%) skewX(-14deg)", opacity: "0" },
          "12%": { opacity: "1" },
          "42%, 100%": { transform: "translateX(220%) skewX(-14deg)", opacity: "0" },
        },

        wiggle: {
          "0%, 88%, 100%": { transform: "rotate(0deg)" },
          "91%": { transform: "rotate(-9deg)" },
          "94%": { transform: "rotate(7deg)" },
          "97%": { transform: "rotate(-4deg)" },
        },
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        scroll: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "bounce-x": {
          "0%, 100%": { transform: "translateX(0)" },
          "50%": { transform: "translateX(4px)" },
        },
        "thinking-logo": {
          "0%, 100%": { transform: "scale(1) rotate(-2deg)" },
          "50%": { transform: "scale(1.08) rotate(2deg)" },
        },
        "thinking-halo": {
          "0%, 100%": { opacity: "0.25", transform: "scale(0.85)" },
          "50%": { opacity: "0.7", transform: "scale(1.15)" },
        },
        "thinking-dot": {
          "0%, 80%, 100%": { opacity: "0.2", transform: "translateY(0)" },
          "40%": { opacity: "1", transform: "translateY(-2px)" },
        },
        "stream-cursor": {
          "0%, 100%": { opacity: "0.15" },
          "50%": { opacity: "1" },
        },
        "orb-float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-5px)" },
        },
        "orb-breathe": {
          "0%, 100%": { transform: "scale(1)", filter: "brightness(1)" },
          "50%": { transform: "scale(1.035)", filter: "brightness(1.015)" },
        },
        "orb-orbit": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "orb-spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "orb-ring": {
          "0%": { transform: "scale(0.92)", opacity: "0.28" },
          "100%": { transform: "scale(1.45)", opacity: "0" },
        },
        "orb-shimmer": {
          "0%, 100%": { opacity: "0.35" },
          "50%": { opacity: "0.6" },
        },
        "cta-pulse": {
          "0%": { boxShadow: "0 0 0 0 hsl(var(--offer-gold) / 0.55)" },
          "70%": { boxShadow: "0 0 0 14px hsl(var(--offer-gold) / 0)" },
          "100%": { boxShadow: "0 0 0 0 hsl(var(--offer-gold) / 0)" },
        },
        "glyph-sheen": {
          "0%": { backgroundPosition: "150% 0" },
          "60%, 100%": { backgroundPosition: "-150% 0" },
        },

      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 280ms cubic-bezier(0.32, 0.72, 0, 1)",
        "slide-up": "slide-up 360ms cubic-bezier(0.32, 0.72, 0, 1)",
        shimmer: "shimmer 3s linear infinite",
        "bounce-x": "bounce-x 1.6s ease-in-out infinite",
        "thinking-logo": "thinking-logo 1.6s ease-in-out infinite",
        "thinking-halo": "thinking-halo 1.8s ease-in-out infinite",
        "thinking-dot": "thinking-dot 1.2s ease-in-out infinite",
        "stream-cursor": "stream-cursor 0.9s ease-in-out infinite",
        "orb-float": "orb-float 30s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        "orb-breathe": "orb-breathe 60s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        "orb-orbit": "orb-orbit 22s linear infinite",
        "orb-spin-slow": "orb-spin-slow 28s linear infinite",
        "orb-ring": "orb-ring 4.5s ease-out infinite",
        "orb-shimmer": "orb-shimmer 30s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        "glyph-sheen": "glyph-sheen 6s cubic-bezier(0.32, 0.72, 0, 1) infinite",
        "brand-sweep": "brand-sweep 7s cubic-bezier(0.32, 0.72, 0, 1) infinite",
        "cta-pulse": "cta-pulse 2.2s ease-out infinite",
        "robot-enter": "robot-enter 0.6s cubic-bezier(0.2, 0.8, 0.3, 1) both",
        "robot-float": "robot-float 3.6s ease-in-out infinite",
        "robot-head": "robot-head 7s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        "robot-blink": "robot-blink 5s ease-in-out infinite",
        "robot-type": "robot-type 0.45s ease-in-out infinite",
        "robot-ponder": "robot-ponder 4s ease-in-out infinite",
        "robot-step": "robot-step 0.34s ease-in-out infinite",
        "robot-frame-a": "robot-frame-a 0.68s steps(1, end) infinite",
        "robot-frame-b": "robot-frame-b 0.68s steps(1, end) infinite",
        marquee: "scroll 32s linear infinite",



      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
