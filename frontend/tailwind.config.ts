import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        stellar: {
          purple: "#7B61FF",
          blue: "#00A2FF",
          dark: "#1A1A2E",
          light: "#F5F7FA",
        },
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-stellar": "linear-gradient(135deg, #7B61FF 0%, #00A2FF 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
