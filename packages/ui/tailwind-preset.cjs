const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        paper: token("paper"),
        surface: token("surface"),
        ink: token("ink"),
        muted: token("muted"),
        line: token("line"),
        accent: { DEFAULT: token("accent"), soft: token("accent-soft") },
        positive: token("positive"),
        negative: token("negative"),
      },
      fontFamily: {
        sans: ["Anek Latin Variable", "system-ui", "sans-serif"],
      },
    },
  },
};
