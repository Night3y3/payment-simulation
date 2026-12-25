import preset from "@repo/ui/tailwind-preset";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    "./app/**/*.tsx",
    "./components/**/*.tsx",
    "../../packages/{auth,inspector,ui}/src/**/*.tsx",
  ],
};
