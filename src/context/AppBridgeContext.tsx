import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { BlockType, LanguageCode, MivraSyncEvent, TimeBlock } from '../types/nasaq';
import { getCurrentHourFloat, getDateKey } from '../utils/logic';

export interface IncomingMivraPayload {
  sourceApp: string;
  title: string;
  kind?: 'booking' | 'task';
  blockType?: BlockType;
  startHour?: number;
  durationMinutes?: number;
  dateKey?: string;
}

interface AppBridgeContextValue {
  bridgeEvents: MivraSyncEvent[];
  channelReady: boolean;
  lastReceivedEvent: MivraSyncEvent | null;
  pushEcosystemItem: (payload: IncomingMivraPayload) => MivraSyncEvent;
  simulateEcosystemBooking: (lang: LanguageCode) => MivraSyncEvent;
}

const AppBridgeContext = createContext<AppBridgeContextValue | null>(null);

interface AppBridgeProviderProps {
  children: React.ReactNode;
  events: MivraSyncEvent[];
  lang: LanguageCode;
  onReceiveSyncedBlock: (block: TimeBlock, event: MivraSyncEvent) => void;
  onNotify: (message: string) => void;
}

declare global {
  interface Window {
    __MIVRA_BRIDGE__?: {
      push: (payload: IncomingMivraPayload) => MivraSyncEvent;
      version: string;
    };
  }
}

export const AppBridgeProvider: React.FC<AppBridgeProviderProps> = ({
  children,
  events,
  lang,
  onReceiveSyncedBlock,
  onNotify,
}) => {
  const [channelReady, setChannelReady] = useState(false);
  const [lastReceivedEvent, setLastReceivedEvent] = useState<MivraSyncEvent | null>(
    null
  );

  const callbackRef = useRef({ onReceiveSyncedBlock, onNotify, lang });
  callbackRef.current = { onReceiveSyncedBlock, onNotify, lang };

  const pushEcosystemItem = useCallback((payload: IncomingMivraPayload): MivraSyncEvent => {
    const nowHour = getCurrentHourFloat();
    const startHour =
      typeof payload.startHour === 'number' &&
      payload.startHour >= 0 &&
      payload.startHour < 24
        ? Math.round(payload.startHour * 4) / 4
        : Math.min(22, Math.max(8, Math.ceil(nowHour + 1)));
    const durationMinutes =
      typeof payload.durationMinutes === 'number' && payload.durationMinutes >= 15
        ? Math.min(240, Math.round(payload.durationMinutes))
        : 45;
    const dateKey = payload.dateKey || getDateKey();
    const blockType: BlockType =
      payload.blockType || (payload.kind === 'booking' ? 'fixed' : 'flexible');

    const syncEvent: MivraSyncEvent = {
      id: `bridge-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sourceApp: payload.sourceApp || 'MIVRA Paper',
      title: payload.title.trim() || 'MIVRA Synced Task',
      kind: payload.kind || 'task',
      blockType,
      startHour,
      durationMinutes,
      dateKey,
      receivedAt: Date.now(),
    };

    const syncedBlock: TimeBlock = {
      id: `blk-mivra-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: syncEvent.title,
      type: syncEvent.blockType,
      startHour: syncEvent.startHour,
      durationMinutes: syncEvent.durationMinutes,
      completed: false,
      category: syncEvent.kind === 'booking' ? 'work' : 'study',
      dateKey: syncEvent.dateKey,
      createdAt: Date.now(),
      sourceApp: syncEvent.sourceApp,
    };

    setLastReceivedEvent(syncEvent);
    callbackRef.current.onReceiveSyncedBlock(syncedBlock, syncEvent);

    const msg =
      callbackRef.current.lang === 'ar'
        ? `تمت مزامنة "${syncEvent.title}" من ${syncEvent.sourceApp}`
        : `Synced "${syncEvent.title}" from ${syncEvent.sourceApp}`;
    callbackRef.current.onNotify(msg);

    return syncEvent;
  }, []);

  const simulateEcosystemBooking = useCallback(
    (currentLang: LanguageCode): MivraSyncEvent => {
      const nextHour = Math.min(21.5, Math.max(9, Math.ceil(getCurrentHourFloat() + 1)));
      return pushEcosystemItem({
        sourceApp: 'MIVRA Paper',
        title:
          currentLang === 'ar'
            ? 'مراجعة ملاحظات ميرفا المتزامنة'
            : 'Synced MIVRA Paper Review',
        kind: 'booking',
        blockType: 'fixed',
        startHour: nextHour,
        durationMinutes: 45,
      });
    },
    [pushEcosystemItem]
  );

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('mivra_ecosystem_bridge');
      setChannelReady(true);
      channel.onmessage = (ev) => {
        const data = ev.data as {
          type?: string;
          payload?: IncomingMivraPayload;
        } | null;
        if (data?.type === 'MIVRA_BRIDGE_PUSH' && data.payload?.title) {
          pushEcosystemItem(data.payload);
        }
      };
    } else {
      setChannelReady(true);
    }

    const handleWindowMessage = (ev: MessageEvent) => {
      const data = ev.data as {
        type?: string;
        payload?: IncomingMivraPayload;
      } | null;
      if (data?.type === 'MIVRA_BRIDGE_PUSH' && data.payload?.title) {
        pushEcosystemItem(data.payload);
      }
    };

    window.addEventListener('message', handleWindowMessage);
    window.__MIVRA_BRIDGE__ = {
      push: pushEcosystemItem,
      version: '1.2.0',
    };

    return () => {
      window.removeEventListener('message', handleWindowMessage);
      channel?.close();
      delete window.__MIVRA_BRIDGE__;
    };
  }, [pushEcosystemItem]);

  return (
    <AppBridgeContext.Provider
      value={{
        bridgeEvents: events,
        channelReady,
        lastReceivedEvent,
        pushEcosystemItem,
        simulateEcosystemBooking,
      }}
    >
      {children}
    </AppBridgeContext.Provider>
  );
};

export function useAppBridge(): AppBridgeContextValue {
  const ctx = useContext(AppBridgeContext);
  if (!ctx) {
    throw new Error('useAppBridge must be used inside AppBridgeProvider');
  }
  return ctx;
}
