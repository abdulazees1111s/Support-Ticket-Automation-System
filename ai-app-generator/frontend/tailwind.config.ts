import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202a",
        cloud: "#f6f7fb",
        coral: "#e85d5a",
        mint: "#2aa889",
        amber: "#d8902f"
      }
    }
  },
  plugins: []
};

export default config;
