import animate from "tailwindcss-animate";

const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const pair = (name) => ({
  DEFAULT: token(name),
  foreground: token(`${name}-foreground`),
});

/** @type {import('tailwindcss').Config} */
export default {
  content: [],
  darkMode: ["selector", '[data-theme="dark"]'],
  plugins: [animate],
  theme: {
    extend: {
      keyframes: {
        "collapsible-down": {
          from: { height: "0", opacity: "0" },
          to: { height: "var(--radix-collapsible-content-height)" },
        },
        "collapsible-up": {
          from: { height: "var(--radix-collapsible-content-height)" },
          to: { height: "0", opacity: "0" },
        },
      },
      animation: {
        "collapsible-down":
          "collapsible-down 240ms cubic-bezier(0.32, 0.72, 0, 1)",
        "collapsible-up": "collapsible-up 200ms cubic-bezier(0.32, 0.72, 0, 1)",
      },
      colors: {
        background: token("background"),
        foreground: token("foreground"),
        card: pair("card"),
        popover: pair("popover"),
        primary: pair("primary"),
        secondary: pair("secondary"),
        muted: pair("muted"),
        accent: pair("accent"),
        destructive: pair("destructive"),
        positive: token("positive"),
        border: token("border"),
        input: token("input"),
        ring: token("ring"),
      },
      fontFamily: {
        sans: ["Anek Latin Variable", "system-ui", "sans-serif"],
      },
    },
  },
};
