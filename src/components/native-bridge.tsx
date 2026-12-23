"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { useUiPreferences } from "./finance-provider";
import { STATUS_BAR_COLORS } from "@/lib/theme";

declare global {
  interface Window {
    DompetNative?: {
      setSystemBars: (hexColor: string, lightIcons: boolean) => void;
    };
  }
}

/**
 * Integrates the Capacitor Android runtime:
 * - Syncs the Android status bar & gesture navigation bar with the active theme mode
 * - Routes hardware Back button presses through WebView history (closing modals
 *   via `useModalBackHandler` first, then navigating back, then exiting at root).
 */
export function NativeBridge() {
  const { themeMode } = useUiPreferences();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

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

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const lightIcons = themeMode === "light";
    const color = STATUS_BAR_COLORS[themeMode];
    window.DompetNative?.setSystemBars(color, lightIcons);

    const style = lightIcons ? Style.Light : Style.Dark;
    StatusBar.setStyle({ style }).catch(() => {});
    StatusBar.setBackgroundColor({ color }).catch(() => {});
  }, [themeMode]);

  return null;
}
