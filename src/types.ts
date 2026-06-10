export interface PollOption {
  id: string;
  text: string;
  votes: string[]; // List of nicknames/handles who voted
}

export interface PollData {
  question: string;
  options: PollOption[];
}

export type MessageType = "text" | "poll" | "system";

export interface Message {
  id: string;
  room: string;
  sender: string;
  content: string;
  timestamp: number;
  type: MessageType;
  poll?: PollData;
}

export interface WhiteboardLine {
  id: string;
  brushColor: string;
  brushRadius: number;
  points: number[]; // Flat array [x1, y1, x2, y2, ...]
}

export interface ActiveUser {
  username: string;
  connectedAt: number;
}

export interface SocketLog {
  id: string;
  timestamp: string;
  direction: "Outgoing (EMIT)" | "Incoming (ON)";
  event: string;
  payload: string;
}
