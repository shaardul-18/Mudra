import type { LandmarkFrame, LanguageCode, TranscriptMessage } from '@/types';
import { getSupabaseClient } from '@/lib/db/supabase';

export type RoomConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type RoomPacket =
  | { kind: 'transcript'; message: TranscriptMessage }
  | { kind: 'landmarks'; frame: LandmarkFrame; sender: 'deaf' | 'hearing' }
  | { kind: 'lang_sync'; inputLang: LanguageCode; ttsLang: LanguageCode }
  | { kind: 'ping'; senderId: string };

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Dual-mode room transport:
 * - Uses Supabase Realtime Broadcast when Supabase keys are configured & online
 * - Falls back cleanly to BroadcastChannel (for zero-key multi-tab / same-device testing)
 */
export class RoomTransport {
  readonly roomCode: string;
  readonly senderId: string;
  private channel: BroadcastChannel | null = null;
  private supaChannel: {
    send(payload: { type: 'broadcast'; event: string; payload: unknown }): Promise<unknown>;
    unsubscribe(): Promise<unknown>;
  } | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private mode: 'supabase' | 'broadcast' = 'broadcast';

  constructor(roomCode: string) {
    this.roomCode = roomCode.toUpperCase();
    this.senderId = `peer-${Math.random().toString(36).slice(2, 8)}`;
  }

  get transportMode(): 'supabase' | 'broadcast' {
    return this.mode;
  }

  connect(handlers: {
    onStateChange: (state: RoomConnectionState) => void;
    onPacket: (packet: RoomPacket) => void;
  }): void {
    handlers.onStateChange('connecting');
    const supabase = getSupabaseClient();

    if (supabase && (typeof navigator === 'undefined' || navigator.onLine)) {
      this.mode = 'supabase';
      const ch = supabase.channel(`mudra-room:${this.roomCode}`, {
        config: { broadcast: { self: false } },
      });

      ch.on('broadcast', { event: 'packet' }, (msg) => {
        const packet = msg.payload as RoomPacket;
        if (packet) handlers.onPacket(packet);
      }).subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          handlers.onStateChange('connected');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          handlers.onStateChange('reconnecting');
          this.reconnectTimer = setTimeout(() => {
            this.disconnect();
            this.connect(handlers);
          }, 2500);
        } else if (status === 'CLOSED') {
          handlers.onStateChange('offline');
        }
      });

      this.supaChannel = ch as unknown as typeof this.supaChannel;
      return;
    }

    // Zero-key local BroadcastChannel fallback
    this.mode = 'broadcast';
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`mudra-room:${this.roomCode}`);
      this.channel.onmessage = (ev) => {
        const packet = ev.data as RoomPacket;
        if (packet) handlers.onPacket(packet);
      };
      handlers.onStateChange('connected');
    } else {
      handlers.onStateChange('offline');
    }
  }

  async send(packet: RoomPacket): Promise<void> {
    if (this.mode === 'supabase' && this.supaChannel) {
      await this.supaChannel.send({
        type: 'broadcast',
        event: 'packet',
        payload: packet,
      });
      return;
    }
    this.channel?.postMessage(packet);
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.supaChannel) {
      void this.supaChannel.unsubscribe();
      this.supaChannel = null;
    }
    this.channel?.close();
    this.channel = null;
  }
}
