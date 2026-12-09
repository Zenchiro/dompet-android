"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * Integrates the Capacitor Android runtime:
 * - Configures the dark status bar (#090d16)
 * - Routes hardware Back button presses through WebView history (closing modals
 *   via `useModalBackHandler` first, then navigating back, then exiting at root).
 */
export function NativeBridge() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: "#090d16" }).catch(() => {});

    const handle = App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back();
      } else {
        App.exitApp();
      }
    });

    return () => {
      handle.then((listener) => listener.remove()).catch(() => {});
    };
  }, []);

  return null;
}
