"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Check if dark class is already on HTML element
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggleTheme = () => {
    const html = document.documentElement;
    if (html.classList.contains("dark")) {
      html.classList.remove("dark");
      setIsDark(false);
      localStorage.setItem("theme", "light");
    } else {
      html.classList.add("dark");
      setIsDark(true);
      localStorage.setItem("theme", "dark");
    }
  };

  return (
    <button
      onClick={toggleTheme}
      className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high text-on-surface-variant relative overflow-hidden"
      aria-label="Toggle Theme"
      style={{ backgroundColor: "var(--color-surface-container)" }}
    >
      <span 
        className="material-symbols-outlined absolute transition-all duration-300"
        style={{ 
          opacity: isDark ? 0 : 1, 
          transform: isDark ? "rotate(90deg) scale(0)" : "rotate(0deg) scale(1)" 
        }}
      >
        dark_mode
      </span>
      <span 
        className="material-symbols-outlined absolute transition-all duration-300"
        style={{ 
          opacity: isDark ? 1 : 0, 
          transform: isDark ? "rotate(0deg) scale(1)" : "rotate(-90deg) scale(0)",
          color: "#fea520" // Yellow for sun
        }}
      >
        light_mode
      </span>
    </button>
  );
}
