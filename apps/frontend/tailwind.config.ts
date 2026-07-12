import type { Config } from "tailwindcss";
const { nextui } = require("@nextui-org/react");

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./node_modules/@nextui-org/theme/dist/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Legacy tokens (kept so older components don't break)
        primary: "#3c436b",
        secondary: "#242840",
        accent: "#dcff9d",

        // AI-vBrain design system
        brand: {
          lime: "#dcff9d",
          "lime-strong": "#c6f26a",
        },
        ink: {
          DEFAULT: "#0b0d11", // app background (near-black)
          900: "#0b0d11",
          800: "#12151c",
          700: "#171b24",
        },
        panel: {
          DEFAULT: "#232a38", // sidebar
          card: "#2a3140", // cards
          hi: "#333b4a", // card headers / hovers
          border: "#39414f",
        },
        muted: {
          DEFAULT: "#9aa0b4",
          strong: "#c7cbe0",
        },
        maroon: {
          DEFAULT: "#3e2626",
          text: "#e7b9b9",
        },
        crosshair: "#4a90d9",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.35s ease-out both",
      },
    },
  },
  darkMode: "class",
  plugins: [nextui()],
};
export default config;
