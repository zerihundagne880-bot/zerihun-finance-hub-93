import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Runs before the page paints, so the saved theme shows without a flash. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      // Private browsing: the theme still changes for this visit.
    }
  };

  return (
    <Button variant="ghost" size="icon-lg" onClick={toggle} aria-label="Switch light or dark theme">
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}
