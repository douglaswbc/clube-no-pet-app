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
        creme: "#FAF7F2",
        terracotta: "#C86432",
        trama: "#DF8A58",
        salvia: "#8C9A76",
        cafe: "#533827",
      },
      fontFamily: {
        heading: ["var(--font-quicksand)", "sans-serif"],
        body: ["var(--font-open-sans)", "sans-serif"],
      },
      boxShadow: {
        artesanal: "0 4px 20px -2px rgba(83, 56, 39, 0.08)",
        card: "0 8px 30px -4px rgba(83, 56, 39, 0.10)",
      },
    },
  },
  plugins: [],
};

export default config;
