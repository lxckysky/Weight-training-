import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "var(--font-noto-thai)",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
      colors: {
        paper: {
          bg: "#F6F5F0",
          card: "#FFFFFF",
          subtle: "#EFECE4",
          line: "#E3E1D8",
          lineStrong: "#CFCBC0",
        },
        ink: {
          primary: "#161615",
          secondary: "#62605A",
          muted: "#8B8880",
        },
        court: {
          DEFAULT: "#D94E1F",
          hover: "#BD4117",
          soft: "#FDECE6",
        },
        gymtag: {
          bg: "#EBF1F6",
          text: "#1E496B",
          border: "#C9D9E6",
        },
        hometag: {
          bg: "#E8F3EC",
          text: "#1D5C38",
          border: "#C4E0CF",
        },
        coretag: {
          bg: "#F6EEF9",
          text: "#6B2F87",
          border: "#DEC7E8",
        },
      },
    },
  },
  plugins: [],
};

export default config;
