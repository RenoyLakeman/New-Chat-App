import React, { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { Message, ActiveUser, SocketLog, WhiteboardLine } from "./types";
import {
  MessageSquare, Users, Send, PlusCircle, Hash,
  Terminal, Vote, Palette, LogOut, Tv,
} from "lucide-react";

import PresentationGuide from "./components/PresentationGuide";
import LiveWhiteboard from "./components/LiveWhiteboard";

export default function App() {
  const [handle, setHandle] = useState("");
  const [joined, setJoined] = useState(false);
  const [nicknameInput, setNicknameInput] = useState("");

  const [activeRoom, setActiveRoom] = useState("general");
  const [customRoomInput, setCustomRoomInput] = useState("");
  const [roomsList, setRoomsList] = useState(["general", "study-group", "q-and-a-prep"]);

  const [activeTab, setActiveTab] = useState<"chat" | "whiteboard" | "presentation">("chat");

  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [drawingsHistory, setDrawingsHistory] = useState<WhiteboardLine[]>([]);
  const [typingUsers, setTypingUsers] = useState<{ [u: string]: boolean }>({});
  const typingTimeoutRef = useRef<number | null>(null);
  const [chatInput, setChatInput] = useState(window.sessionStorage.getItem("chat_input") || "");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [socketLogs, setSocketLogs] = useState<SocketLog[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const pushLocalLog = (direction: "Outgoing (EMIT)" | "Incoming (ON)", event: string, payload: any) => {
    const serialized = typeof payload === "object" ? JSON.stringify(payload) : String(payload);
    const short = serialized.length > 90 ? serialized.substring(0, 90) + "…" : serialized;
    setSocketLogs(prev =>
      [{ id: "log_" + Math.random().toString(36).substring(2, 9), timestamp: new Date().toLocaleTimeString(), direction, event, payload: short }, ...prev].slice(0, 40)
    );
  };

  const initSocketConnection = (chosenHandle: string, selectedRoom: string) => {
    const socketUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    pushLocalLog("Outgoing (EMIT)", "connection-init", { url: socketUrl });
    const socket = io(socketUrl, { transports: ["websocket"], autoConnect: true });
    socketRef.current = socket;
    socket.on("connect", () => {
      setIsConnected(true);
      pushLocalLog("Incoming (ON)", "connect", { socketId: socket.id, status: "established" });
      socket.emit("join-room", { username: chosenHandle, room: selectedRoom });
      pushLocalLog("Outgoing (EMIT)", "join-room", { username: chosenHandle, room: selectedRoom });
    });
    socket.on("disconnect", () => {
      setIsConnected(false);
      pushLocalLog("Incoming (ON)", "disconnect", "disconnected");
    });
    socket.on("room-data", ({ messages, drawings, activeUsers }) => {
      setMessages(messages); setDrawingsHistory(drawings); setActiveUsers(activeUsers);
      pushLocalLog("Incoming (ON)", "room-data", { messagesCount: messages.length, drawingsCount: drawings.length, onlineUsers: activeUsers });
    });
    socket.on("receive-message", (msg: Message) => {
      setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
      pushLocalLog("Incoming (ON)", "receive-message", msg);
    });
    socket.on("message-updated", (u: Message) => {
      setMessages(prev => prev.map(m => m.id === u.id ? u : m));
      pushLocalLog("Incoming (ON)", "message-updated", u);
    });
    socket.on("user-typing", ({ username, isTyping }) => setTypingUsers(prev => ({ ...prev, [username]: isTyping })));
    socket.on("presence-update", (roster: ActiveUser[]) => {
      setActiveUsers(roster);
      pushLocalLog("Incoming (ON)", "presence-update", roster);
    });
    return () => { socket.disconnect(); };
  };

  const handleRoomChange = (room: string) => {
    if (!room || room === activeRoom) return;
    setActiveRoom(room);
    setTypingUsers({});
    if (socketRef.current) {
      socketRef.current.emit("join-room", { username: handle, room });
      pushLocalLog("Outgoing (EMIT)", "join-room", { username: handle, room });
    }
  };

  const handleAddNewRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = customRoomInput.trim().replace(/\s+/g, "-").toLowerCase();
    if (!formatted) return;
    if (!roomsList.includes(formatted)) setRoomsList(prev => [...prev, formatted]);
    setCustomRoomInput("");
    handleRoomChange(formatted);
  };

  const handleSendTextMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !socketRef.current) return;
    const payload = { content: chatInput.trim(), type: "text" };
    socketRef.current.emit("send-message", payload);
    pushLocalLog("Outgoing (EMIT)", "send-message", payload);
    setChatInput("");
    window.sessionStorage.removeItem("chat_input");
    socketRef.current.emit("typing", false);
  };

  const handleChatInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setChatInput(val);
    window.sessionStorage.setItem("chat_input", val);
    if (socketRef.current) {
      socketRef.current.emit("typing", true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => { socketRef.current?.emit("typing", false); }, 1500) as unknown as number;
    }
  };

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || !socketRef.current) return;
    const options = pollOptions.map(o => o.trim()).filter(Boolean);
    if (options.length < 2) return;
    const payload = {
      content: "[Poll]: " + pollQuestion.trim(),
      type: "poll",
      poll: { question: pollQuestion.trim(), options: options.map((opt, i) => ({ id: "opt_" + i, text: opt, votes: [] })) }
    };
    socketRef.current.emit("send-message", payload);
    pushLocalLog("Outgoing (EMIT)", "send-message", payload);
    setPollQuestion(""); setPollOptions(["", ""]);
  };

  const handleVoteChoice = (messageId: string, optionId: string) => {
    if (socketRef.current) {
      socketRef.current.emit("poll-vote", { messageId, optionId });
      pushLocalLog("Outgoing (EMIT)", "poll-vote", { messageId, optionId });
    }
  };

  const handleJoinLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nicknameInput.trim();
    if (!clean) return;
    setHandle(clean); setJoined(true);
    initSocketConnection(clean, activeRoom);
  };

  const handleLeaveClassRoom = () => {
    socketRef.current?.disconnect();
    setJoined(false); setIsConnected(false); setMessages([]); setSocketLogs([]);
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, typingUsers]);

  const fmtTime = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  // ─── Login screen ───────────────────────────────────────────────────────────
  if (!joined) {
    return (
      <div style={{ background: "var(--bg)", minHeight: "100vh" }} className="flex items-center justify-center p-4">
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)" }} className="rounded-2xl p-8 w-full max-w-sm space-y-6">

          <div>
            <h1 className="text-xl font-semibold text-white">Real-Time Chat</h1>
            <p style={{ color: "var(--text-muted)" }} className="text-sm mt-1">Pick a name and a channel to start.</p>
          </div>

          <form onSubmit={handleJoinLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label style={{ color: "var(--text-dim)" }} className="text-xs font-medium block">Your name</label>
              <input
                type="text" required maxLength={20}
                placeholder="e.g. Alex"
                value={nicknameInput}
                onChange={e => setNicknameInput(e.target.value)}
                style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 transition"
              />
            </div>

            <div className="space-y-1.5">
              <label style={{ color: "var(--text-dim)" }} className="text-xs font-medium block">Channel</label>
              <div className="flex gap-2 flex-wrap">
                {["general", "study-group", "q-and-a-prep"].map(room => (
                  <button
                    key={room} type="button" onClick={() => setActiveRoom(room)}
                    style={{
                      background: activeRoom === room ? "var(--accent-dim)" : "var(--bg)",
                      border: `1px solid ${activeRoom === room ? "var(--accent)" : "var(--border)"}`,
                      color: activeRoom === room ? "#a5b4fc" : "var(--text-muted)"
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition"
                  >
                    #{room}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              style={{ background: "var(--accent)" }}
              className="w-full py-2.5 rounded-lg text-sm font-medium text-white hover:opacity-90 transition"
            >
              Join
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ─── Main app ────────────────────────────────────────────────────────────────
  const tabs = [
    { id: "chat" as const, label: "Chat", icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: "whiteboard" as const, label: "Whiteboard", icon: <Palette className="w-3.5 h-3.5" /> },
    { id: "presentation" as const, label: "Slides", icon: <Tv className="w-3.5 h-3.5" /> },
  ];

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }} className="flex flex-col font-sans text-sm">

      {/* Header */}
      <header style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }} className="flex items-center justify-between px-4 py-2.5 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-white text-sm">Chat</span>
          <span style={{ color: isConnected ? "#34d399" : "#f87171" }} className="text-xs">
            {isConnected ? "● connected" : "○ disconnected"}
          </span>
        </div>

        {/* Tabs */}
        <div style={{ background: "var(--bg)", border: "1px solid var(--border)" }} className="flex items-center gap-0.5 p-1 rounded-lg">
          {tabs.map(tab => (
            <button
              key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{
                background: activeTab === tab.id ? "var(--surface)" : "transparent",
                color: activeTab === tab.id ? "var(--text)" : "var(--text-muted)",
                border: activeTab === tab.id ? "1px solid var(--border)" : "1px solid transparent",
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer"
            >
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span style={{ color: "var(--text-muted)" }} className="text-xs">{handle}</span>
          <button
            onClick={handleLeaveClassRoom}
            style={{ color: "var(--text-muted)", border: "1px solid var(--border)" }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:text-red-400 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Leave
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 flex overflow-hidden" style={{ height: "calc(100vh - 49px)" }}>

        {/* Left sidebar */}
        <aside style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }} className="w-44 hidden lg:flex flex-col shrink-0 p-3 space-y-4">
          <div className="space-y-1">
            <p style={{ color: "var(--text-muted)" }} className="text-xs font-medium px-2 pb-1">Channels</p>
            {roomsList.map(room => (
              <button
                key={room} onClick={() => handleRoomChange(room)}
                style={{
                  background: activeRoom === room ? "var(--accent-dim)" : "transparent",
                  color: activeRoom === room ? "#a5b4fc" : "var(--text-muted)",
                }}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer hover:text-white transition"
              >
                <Hash className="w-3 h-3 shrink-0" />{room}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddNewRoom} className="flex gap-1">
            <input
              type="text" required placeholder="new room"
              value={customRoomInput} onChange={e => setCustomRoomInput(e.target.value)}
              style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
              className="flex-1 min-w-0 px-2 py-1 rounded-lg text-xs outline-none focus:border-indigo-500 transition"
            />
            <button type="submit" aria-label="Add room" style={{ color: "var(--text-muted)" }} className="p-1 hover:text-white transition cursor-pointer">
              <PlusCircle className="w-4 h-4" />
            </button>
          </form>

          {/* User */}
          <div className="mt-auto pt-3" style={{ borderTop: "1px solid var(--border)" }}>
            <div className="flex items-center gap-2 px-1">
              <div style={{ background: "var(--accent-dim)", color: "#a5b4fc" }} className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0">
                {handle.charAt(0).toUpperCase()}
              </div>
              <span style={{ color: "var(--text-dim)" }} className="text-xs truncate">{handle}</span>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {activeTab === "chat" && (
            <div className="flex flex-col h-full overflow-hidden">
              {/* Channel bar */}
              <div style={{ borderBottom: "1px solid var(--border)" }} className="px-4 py-2.5 flex items-center gap-2 shrink-0">
                <Hash className="w-4 h-4" style={{ color: "var(--text-muted)" }} />
                <span className="font-medium text-white text-sm">{activeRoom}</span>
                <span style={{ color: "var(--text-muted)" }} className="text-xs ml-1">{messages.length} messages</span>
              </div>

              {/* Messages */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full space-y-2 select-none">
                    <MessageSquare className="w-8 h-8" style={{ color: "var(--border)" }} />
                    <p style={{ color: "var(--text-muted)" }} className="text-sm">No messages yet</p>
                  </div>
                )}

                {messages.map(msg => {
                  if (msg.type === "system") return (
                    <div key={msg.id} className="flex justify-center">
                      <span style={{ color: "var(--text-muted)", background: "var(--surface)", border: "1px solid var(--border)" }} className="text-xs px-3 py-1 rounded-full">
                        {msg.content}
                      </span>
                    </div>
                  );

                  const isMe = msg.sender === handle;
                  return (
                    <div key={msg.id} className={`flex gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}>
                      {!isMe && (
                        <div style={{ background: "var(--accent-dim)", color: "#a5b4fc" }} className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5 uppercase">
                          {msg.sender.charAt(0)}
                        </div>
                      )}
                      <div className="max-w-[75%] space-y-1">
                        <div className={`flex items-baseline gap-2 ${isMe ? "justify-end" : ""}`}>
                          <span style={{ color: isMe ? "#a5b4fc" : "var(--text-dim)" }} className="text-xs font-medium">{msg.sender}</span>
                          <span style={{ color: "var(--text-muted)" }} className="text-[10px]">{fmtTime(msg.timestamp)}</span>
                        </div>

                        {msg.type === "poll" && msg.poll ? (
                          <div style={{ background: "var(--surface)", border: "1px solid var(--border)" }} className="rounded-xl p-3 space-y-2.5 w-72">
                            <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                              <Vote className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--accent)" }} />
                              {msg.poll.question}
                            </p>
                            <div className="space-y-1.5">
                              {msg.poll.options.map(opt => {
                                const total = msg.poll?.options.reduce((a, o) => a + o.votes.length, 0) || 0;
                                const pct = total > 0 ? Math.round((opt.votes.length / total) * 100) : 0;
                                const voted = opt.votes.includes(handle);
                                return (
                                  <React.Fragment key={opt.id}>
                                    <button onClick={() => handleVoteChoice(msg.id, opt.id)}
                                      style={{
                                        background: voted ? "var(--accent-dim)" : "var(--bg)",
                                        border: `1px solid ${voted ? "var(--accent)" : "var(--border)"}`,
                                      }}
                                      className="w-full relative rounded-lg overflow-hidden cursor-pointer transition"
                                    >
                                      <div style={{ width: `${pct}%`, background: "rgba(99,102,241,0.1)" }} className="absolute inset-y-0 left-0 transition-all duration-300" />
                                      <div className="relative flex items-center justify-between px-2.5 py-1.5">
                                        <span style={{ color: voted ? "#a5b4fc" : "var(--text-dim)" }} className="text-xs">{opt.text}</span>
                                        <span style={{ color: "var(--text-muted)" }} className="text-[10px] font-mono">{pct}%</span>
                                      </div>
                                    </button>
                                    {opt.votes.length > 0 && (
                                      <div style={{ color: "var(--text-muted)" }} className="text-[10px] font-mono pl-1 truncate">
                                        Voters: {opt.votes.join(", ")}
                                      </div>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div style={{
                            background: isMe ? "var(--accent)" : "var(--surface)",
                            border: isMe ? "none" : "1px solid var(--border)",
                            color: isMe ? "white" : "var(--text)",
                            borderRadius: isMe ? "12px 12px 4px 12px" : "4px 12px 12px 12px"
                          }} className="px-3 py-2 text-sm leading-relaxed break-words">
                            {msg.content}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {Object.entries(typingUsers).some(([u, t]) => t && u !== handle) && (
                  <div style={{ color: "var(--text-muted)" }} className="text-xs pl-9">
                    {Object.entries(typingUsers).filter(([u, t]) => t && u !== handle).map(([u]) => u).join(", ")} typing…
                  </div>
                )}
              </div>

              {/* Input bar */}
              <div style={{ borderTop: "1px solid var(--border)" }} className="p-3 shrink-0">
                <form onSubmit={handleSendTextMessage} className="flex gap-2">
                  <input
                    type="text" required maxLength={500}
                    placeholder={`Message #${activeRoom}`}
                    value={chatInput} onChange={handleChatInputChange}
                    style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
                    className="flex-1 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500 transition placeholder:text-gray-600"
                  />
                  <button type="submit" aria-label="Send message" style={{ background: "var(--accent)" }} className="p-2.5 rounded-lg text-white hover:opacity-90 transition cursor-pointer">
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === "whiteboard" && (
            <div className="p-4 h-full overflow-hidden">
              <LiveWhiteboard socket={socketRef.current} roomName={activeRoom} initialDrawings={drawingsHistory} />
            </div>
          )}

          {activeTab === "presentation" && (
            <div className="p-4 h-full overflow-hidden">
              <PresentationGuide />
            </div>
          )}
        </main>

        {/* Right sidebar */}
        <aside style={{ background: "var(--surface)", borderLeft: "1px solid var(--border)" }} className="w-56 hidden lg:flex flex-col shrink-0 p-3 space-y-5 overflow-y-auto">

          {/* Online users */}
          <div className="space-y-2">
            <p style={{ color: "var(--text-muted)" }} className="text-xs font-medium flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Online · {activeUsers.length}
            </p>
            <div className="space-y-1">
              {activeUsers.map((u, i) => (
                <div key={i} className="flex items-center gap-2 px-1 py-1">
                  <span style={{ color: "#34d399" }} className="text-[8px]">●</span>
                  <span style={{ color: u.username === handle ? "#a5b4fc" : "var(--text-dim)" }} className="text-xs truncate">{u.username}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Poll creator */}
          <div style={{ borderTop: "1px solid var(--border)" }} className="pt-4 space-y-2">
            <p style={{ color: "var(--text-muted)" }} className="text-xs font-medium flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5" /> Create Poll
            </p>
            <form onSubmit={handleCreatePoll} className="space-y-2">
              <input
                type="text" required maxLength={80} placeholder="Question"
                value={pollQuestion} onChange={e => setPollQuestion(e.target.value)}
                style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
                className="w-full px-2.5 py-2 rounded-lg text-xs outline-none focus:border-indigo-500 transition"
              />
              {pollOptions.map((opt, i) => (
                <input key={i} type="text" required placeholder={`Option ${i + 1}`}
                  value={opt} onChange={e => { const v = [...pollOptions]; v[i] = e.target.value; setPollOptions(v); }}
                  style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs outline-none focus:border-indigo-500 transition"
                />
              ))}
              <div className="flex gap-1.5">
                {pollOptions.length < 4 && (
                  <button type="button" onClick={() => setPollOptions(p => [...p, ""])}
                    style={{ color: "var(--text-muted)", border: "1px solid var(--border)" }}
                    className="px-2 py-1 rounded-lg text-[11px] hover:text-white transition cursor-pointer"
                  >+ option</button>
                )}
                <button type="submit" style={{ background: "var(--accent)" }}
                  className="flex-1 py-1.5 rounded-lg text-[11px] text-white font-medium hover:opacity-90 transition cursor-pointer"
                >Send</button>
              </div>
            </form>
          </div>

          {/* Socket log */}
          <div style={{ borderTop: "1px solid var(--border)" }} className="pt-4 flex-1 flex flex-col min-h-0 space-y-2">
            <p style={{ color: "var(--text-muted)" }} className="text-xs font-medium flex items-center gap-1.5 shrink-0">
              <Terminal className="w-3.5 h-3.5" /> Event Log
            </p>
            <div style={{ background: "var(--bg)", border: "1px solid var(--border)" }} className="flex-1 overflow-y-auto rounded-lg p-2 space-y-1.5 text-[10px] font-mono min-h-0">
              {socketLogs.length === 0 ? (
                <p style={{ color: "var(--text-muted)" }} className="text-center py-3">No events yet</p>
              ) : socketLogs.map(log => (
                <div key={log.id} style={{ borderBottom: "1px solid var(--border)" }} className="pb-1.5 last:border-0">
                  <div className="flex items-center justify-between gap-1">
                    <span style={{ color: log.direction.startsWith("Outgoing") ? "#fbbf24" : "#818cf8" }} className="font-semibold text-[9px] uppercase">
                      {log.direction.split(" ")[0]}
                    </span>
                    <span style={{ color: "var(--text-dim)" }} className="truncate text-[9px] max-w-[90px]">{log.event}</span>
                    <span style={{ color: "var(--text-muted)" }} className="text-[8px] shrink-0">{log.timestamp}</span>
                  </div>
                  <p style={{ color: "var(--text-muted)" }} className="truncate mt-0.5">{log.payload}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
}