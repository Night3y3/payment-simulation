import preset from "@repo/ui/tailwind-preset";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    "./index.html",
    "./src/**/*.tsx",
    "../../packages/{inspector,ui}/src/**/*.tsx",
  ],
};
