// Plain (server-safe) theme metadata. Colours themselves live in app/globals.css;
// `preview` only draws a theme's mini card inside the picker.

export type ThemeId =
  | "exam-hall"
  | "clean"
  | "sepia"
  | "graphite"
  | "midnight"
  | "darcula"
  | "dracula"
  | "one-dark"
  | "tokyo-night"
  | "catppuccin-mocha"
  | "nord"
  | "gruvbox-dark"
  | "solarized-light"
  | "catppuccin-latte";
export type ThemeChoice = ThemeId | "system";

export type ThemeMeta = {
  id: ThemeId;
  name: string;
  mode: "light" | "dark";
  group: "Originals" | "Editor themes";
  blurb: string;
  /** paper, surface, ink, accent, mark */
  preview: [string, string, string, string, string];
};

export const THEMES: ThemeMeta[] = [
  { id: "exam-hall", name: "Exam Hall", mode: "light", group: "Originals", blurb: "Printed paper, serif questions", preview: ["#f7f4ec", "#fffdf7", "#1c1b19", "#1c1b19", "#c8102e"] },
  { id: "clean", name: "Clean", mode: "light", group: "Originals", blurb: "White and blue, no frills", preview: ["#ffffff", "#f7f8fa", "#111827", "#2563eb", "#dc2626"] },
  { id: "sepia", name: "Sepia", mode: "light", group: "Originals", blurb: "Warm and low-glare for long sessions", preview: ["#f3ead6", "#f9f3e4", "#3b2f22", "#8b5e34", "#b23a2b"] },
  { id: "graphite", name: "Graphite", mode: "dark", group: "Originals", blurb: "Neutral dark, one soft accent", preview: ["#141518", "#1b1c20", "#e4e4e7", "#a5b4fc", "#f59e8b"] },
  { id: "midnight", name: "Midnight", mode: "dark", group: "Originals", blurb: "Calm navy with a muted teal", preview: ["#0f1a28", "#152236", "#d9e3ee", "#7cc4c9", "#f0939b"] },

  { id: "darcula", name: "Darcula", mode: "dark", group: "Editor themes", blurb: "IntelliJ's default dark", preview: ["#2b2b2b", "#313335", "#bbc4ce", "#cc7832", "#ffc66d"] },
  { id: "dracula", name: "Dracula", mode: "dark", group: "Editor themes", blurb: "Purple, pink and neon green", preview: ["#282a36", "#21222c", "#f8f8f2", "#bd93f9", "#ff79c6"] },
  { id: "one-dark", name: "One Dark", mode: "dark", group: "Editor themes", blurb: "Atom / VS Code classic", preview: ["#282c34", "#21252b", "#c8ced8", "#61afef", "#e5c07b"] },
  { id: "tokyo-night", name: "Tokyo Night", mode: "dark", group: "Editor themes", blurb: "Deep indigo with city-light blues", preview: ["#1a1b26", "#222436", "#c0caf5", "#7aa2f7", "#ff9e64"] },
  { id: "catppuccin-mocha", name: "Catppuccin Mocha", mode: "dark", group: "Editor themes", blurb: "Soft pastels on dark", preview: ["#1e1e2e", "#181825", "#cdd6f4", "#cba6f7", "#fab387"] },
  { id: "nord", name: "Nord", mode: "dark", group: "Editor themes", blurb: "Arctic blue-grey, very calm", preview: ["#2e3440", "#3b4252", "#eceff4", "#88c0d0", "#ebcb8b"] },
  { id: "gruvbox-dark", name: "Gruvbox Dark", mode: "dark", group: "Editor themes", blurb: "Retro warm browns and yellows", preview: ["#282828", "#32302f", "#ebdbb2", "#fabd2f", "#fe8019"] },
  { id: "solarized-light", name: "Solarized Light", mode: "light", group: "Editor themes", blurb: "The classic low-contrast cream", preview: ["#fdf6e3", "#f5efdc", "#4a5c63", "#268bd2", "#dc322f"] },
  { id: "catppuccin-latte", name: "Catppuccin Latte", mode: "light", group: "Editor themes", blurb: "Pastels on light grey", preview: ["#eff1f5", "#e6e9ef", "#4c4f69", "#8839ef", "#d20f39"] },
];

export const THEME_KEY = "qp.theme";

/** Runs inline in <head> before paint, so a saved theme never flashes the default. */
export const themeBootScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t&&${JSON.stringify(
  THEMES.map((t) => t.id),
)}.indexOf(t)>-1)document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
