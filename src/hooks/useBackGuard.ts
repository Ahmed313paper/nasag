import { useEffect, useRef } from 'react';
import type { TabId } from '../types/nasaq';

interface BackGuardOptions {
  activeTab: TabId;
  hasOverlayOpen: boolean;
  hasExpandedSettingsRow: boolean;
  onCloseTopOverlay: () => void;
  onCollapseSettingsRow: () => void;
  onReturnToToday: () => void;
  onShowExitToast: () => void;
}

/**
 * Rule 3: Multi-Step Android Back-Gesture Guard (Single-Sentinel History Guard)
 * Uses a single sentinel state and stateRef so popstate resolves cleanly:
 * (a) Close topmost overlay/modal/sheet or collapse settings row
 * (b) If on non-default tab, return to 'today'
 * (c) On default tab root, show toast and allow exit if swiped again within 2.2s
 */
export function useBackGuard(options: BackGuardOptions) {
  const stateRef = useRef(options);
  stateRef.current = options;

  const lastBackTimeRef = useRef<number>(0);
  const allowingExitRef = useRef<boolean>(false);

  useEffect(() => {
    const armSentinel = () => {
      try {
        if (!window.history.state || !window.history.state.nasaqGuard) {
          window.history.pushState({ nasaqGuard: true }, '');
        }
      } catch {
        // Ignore restricted history APIs
      }
    };

    armSentinel();

    const handleFirstInteract = () => {
      armSentinel();
    };

    const handlePopState = () => {
      if (allowingExitRef.current) {
        return;
      }

      const current = stateRef.current;

      // Priority (a): Close topmost overlay or collapse settings row
      if (current.hasOverlayOpen) {
        current.onCloseTopOverlay();
        armSentinel();
        return;
      }

      if (current.hasExpandedSettingsRow) {
        current.onCollapseSettingsRow();
        armSentinel();
        return;
      }

      // Priority (b): Return to default 'today' tab
      if (current.activeTab !== 'today') {
        current.onReturnToToday();
        armSentinel();
        return;
      }

      // Priority (c): Double-swipe within 2.2s to exit
      const now = Date.now();
      if (now - lastBackTimeRef.current <= 2200) {
        allowingExitRef.current = true;
        window.history.back();
        return;
      }

      lastBackTimeRef.current = now;
      current.onShowExitToast();
      armSentinel();
    };

    window.addEventListener('pointerdown', handleFirstInteract, { once: true, passive: true });
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteract);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);
}
