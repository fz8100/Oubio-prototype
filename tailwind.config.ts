import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./locales/**/*.json"],
  theme: {
    extend: {
      colors: {
        page: {
          start: "var(--page-bg-start)",
          middle: "var(--page-bg-middle)",
          end: "var(--page-bg-end)",
        },
        app: {
          bg: "var(--app-bg)",
        },
        surface: {
          DEFAULT: "var(--surface)",
          subtle: "var(--surface-subtle)",
          selected: "var(--surface-selected)",
        },
        text: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          tertiary: "var(--text-tertiary)",
        },
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          soft: "var(--accent-soft)",
        },
        semantic: {
          blue: "var(--blue)",
          "blue-soft": "var(--blue-soft)",
          green: "var(--green)",
          "green-soft": "var(--green-soft)",
          orange: "var(--orange)",
          "orange-soft": "var(--orange-soft)",
          red: "var(--red)",
          "red-soft": "var(--red-soft)",
          violet: "var(--violet)",
          "violet-soft": "var(--violet-soft)",
          yellow: "var(--yellow)",
          "yellow-soft": "var(--yellow-soft)",
        },
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
      },
      boxShadow: {
        shell: "var(--shadow-shell)",
        popover: "var(--shadow-popover)",
      },
      fontFamily: {
        sans: ["Geist", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
