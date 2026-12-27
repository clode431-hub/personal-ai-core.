/** Stub P2P for public deploy. */

export type PeerInfo = {
  id: string;
  name?: string;
};

export type P2PRoomOptions = {
  roomId?: string;
  peerId?: string;
  onPeer?: (peer: PeerInfo) => void;
  onMessage?: (peerId: string, data: unknown) => void;
};

export type SignalKind = "offer" | "answer" | "candidate";

export type PeerRow = {
  id: string;
  peer_id: string;
  room_id: string;
  created_at?: string;
};

export type SignalRow = {
  id: string;
  room_id: string;
  from_peer_id: string;
  to_peer_id: string;
  kind: SignalKind;
  payload: unknown;
};

export type RtcPollResponse = {
  peers: PeerRow[];
  signals: SignalRow[];
};

export const defaultIceServers: RTCIceServer[] = [];

export class P2PRoom {
  constructor(_opts?: P2PRoomOptions) {}
  connect() {}
  close() {}
}
