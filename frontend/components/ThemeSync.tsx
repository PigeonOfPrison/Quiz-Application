"use client";

import { useEffect } from "react";
import { data } from "@/lib/data";
import { onSessionChange, readSession } from "@/lib/session";
import { getThemeChoice, hasStoredTheme, isThemeId, onThemeChange, setThemeChoice } from "@/lib/theme";

/**
 * Keeps the theme in the user's profile:
 * - a theme picked while signed in is saved to user-data;
 * - on sign-in, a browser with no theme of its own takes the saved one.
 * Renders nothing; failures are ignored, since the theme is only a convenience.
 */
export function ThemeSync() {
  useEffect(() => {
    let applying = false;

    // Saved right away (theme changes are rare clicks); saveTheme uses a keepalive request,
    // so a navigation or reload straight after the click doesn't cancel it.
    const stopTheme = onThemeChange(() => {
      if (applying || !readSession()) return;
      const choice = getThemeChoice();
      data.saveTheme(choice === "system" ? null : choice).catch(() => {});
    });

    let wasSignedIn = readSession() !== null;
    const stopSession = onSessionChange((s) => {
      const signedIn = s !== null;
      if (signedIn && !wasSignedIn && !hasStoredTheme()) {
        data
          .getProfile()
          .then((p) => {
            if (p.theme && isThemeId(p.theme) && !hasStoredTheme()) {
              applying = true;
              setThemeChoice(p.theme);
              applying = false;
            }
          })
          .catch(() => {});
      }
      wasSignedIn = signedIn;
    });

    return () => {
      stopTheme();
      stopSession();
    };
  }, []);

  return null;
}
