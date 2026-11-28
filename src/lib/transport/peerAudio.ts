import type { LandmarkFrame } from '@/types';

export function isPeerServerConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PEERJS_HOST);
}

/**
 * Optional PeerJS WebRTC audio + landmark data channel helper.
 * Lazy-loads `peerjs` only when user enables live WebRTC call audio/landmarks
 * and a PeerJS server host is configured. Never transmits raw video.
 */
export class PeerCallHelper {
  private peer: {
    id: string;
    on(event: string, cb: (...args: unknown[]) => void): void;
    connect(id: string): { on(ev: string, cb: (...a: unknown[]) => void): void; send(data: unknown): void };
    call(id: string, stream: MediaStream): { on(ev: string, cb: (...a: unknown[]) => void): void };
    destroy(): void;
  } | null = null;
  private localStream: MediaStream | null = null;
  private dataConn: { send(data: unknown): void } | null = null;

  async start(
    peerId: string,
    options: {
      enableAudio: boolean;
      onRemoteAudioStream?: (stream: MediaStream) => void;
      onRemoteLandmarks?: (frame: LandmarkFrame) => void;
      onReady?: (id: string) => void;
      onError?: (msg: string) => void;
    }
  ): Promise<void> {
    try {
      const host = process.env.NEXT_PUBLIC_PEERJS_HOST || undefined;
      if (!host) {
        options.onError?.('PeerJS server key not set; using local room transcript sync.');
        return;
      }

      const { default: Peer } = await import('peerjs');
      const port = process.env.NEXT_PUBLIC_PEERJS_PORT
        ? Number(process.env.NEXT_PUBLIC_PEERJS_PORT)
        : undefined;
      const path = process.env.NEXT_PUBLIC_PEERJS_PATH || undefined;

      const peer = new Peer(peerId, { host, port, path }) as unknown as NonNullable<
        typeof this.peer
      >;
      this.peer = peer;

      if (options.enableAudio && typeof navigator !== 'undefined' && navigator.mediaDevices) {
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch {
          this.localStream = null;
        }
      }

      peer.on('open', (id) => options.onReady?.(String(id)));
      peer.on('connection', (conn) => {
        const c = conn as { on(ev: string, cb: (d: unknown) => void): void; send(d: unknown): void };
        this.dataConn = c;
        c.on('data', (data) => {
          const pkt = data as { kind?: string; frame?: LandmarkFrame };
          if (pkt?.kind === 'landmarks' && pkt.frame) {
            options.onRemoteLandmarks?.(pkt.frame);
          }
        });
      });
      peer.on('call', (call) => {
        const mediaCall = call as {
          answer(s?: MediaStream): void;
          on(ev: string, cb: (s: MediaStream) => void): void;
        };
        mediaCall.answer(this.localStream ?? undefined);
        mediaCall.on('stream', (remoteStream) => {
          options.onRemoteAudioStream?.(remoteStream);
        });
      });
      peer.on('error', () => {
        options.onError?.('PeerJS signaling unavailable; using room transcript sync.');
      });
    } catch {
      options.onError?.('PeerJS audio unavailable.');
    }
  }

  connectToPeer(remoteId: string, enableAudio: boolean, onRemoteStream?: (s: MediaStream) => void): void {
    if (!this.peer) return;
    const conn = this.peer.connect(remoteId);
    this.dataConn = conn;
    if (enableAudio && this.localStream) {
      const call = this.peer.call(remoteId, this.localStream);
      call.on('stream', (s) => onRemoteStream?.(s as MediaStream));
    }
  }

  sendLandmarks(frame: LandmarkFrame): void {
    this.dataConn?.send({ kind: 'landmarks', frame });
  }

  stop(): void {
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.peer?.destroy();
    this.peer = null;
    this.dataConn = null;
  }
}
