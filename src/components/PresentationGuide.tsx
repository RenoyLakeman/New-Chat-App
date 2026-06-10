import React, { useState } from "react";
import { 
  BookOpen, 
  Cpu, 
  Layers, 
  Terminal, 
  HelpCircle, 
  Eye, 
  ArrowRight,
  Server,
  Code2,
  RefreshCw,
  Sparkles,
  CheckCircle2
} from "lucide-react";

interface QAPair {
  question: string;
  answer: string;
  category: "Socket.io" | "React.js" | "Node.js" | "WebSockets";
}

export default function PresentationGuide() {
  const [selectedQAIndex, setSelectedQAIndex] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"architecture" | "qa" | "technologies">("architecture");

  const qaData: QAPair[] = [
    {
      category: "Socket.io",
      question: "Why did you use Socket.io instead of Node's native WebSocket class?",
      answer: "Socket.io is more than a WebSocket client. It delivers out-of-the-box auto-reconnection, heartbeat checks (ping/pong) to terminate ghost sockets, packet buffering during network drops, and native 'rooms' / namespaces out of the box which we used for channel isolation. Native WebSockets require writing these from scratch."
    },
    {
      category: "Node.js",
      question: "How does the Node.js/Express backend handle WebSocket upgrade handshakes?",
      answer: "When a socket client initiates connection, it sends an HTTP GET request with an 'Upgrade: websocket' header. The Express/HTTP server intercepts this, validates it, and hands the TCP connection over to Socket.io to establish a continuous, bi-directional socket stream over standard TCP on port 3000."
    },
    {
      category: "React.js",
      question: "How does React state stay synchronized with asynchronous socket events?",
      answer: "We register socket event listeners inside React's 'useEffect' hooks. When an event is received, our listeners trigger stable React state dispatches. We return a cleanup function in our useEffect to unregister these listeners ('socket.off(event)'), preventing memory leaks and duplicate listener chains on re-render."
    },
    {
      category: "Socket.io",
      question: "How does the server isolate messages so that users only see chats in their current room?",
      answer: "We utilize Socket.io's built-in namespace clustering via 'socket.join(room)'. When a message or stroke is generated, the server restricts broadcasting by using 'io.to(room).emit()', ensuring only clients indexed in that specific cluster receive the payloads. This prevents bleed-over between rooms."
    },
    {
      category: "Node.js",
      question: "Is Express required just to host Socket.io?",
      answer: "No, Socket.io can bind to any raw Node http.Server. However, we used Express as our server middleware to serve static front-end assets through the static-file directory ('dist') in production, and to expose status checkpoints like '/api/health' for monitoring."
    },
    {
      category: "React.js",
      question: "Why is the drawing state rendered on a `<canvas>` instead of general React DOM nodes?",
      answer: "Drawing thousands of lines in real-time would overload React's virtual DOM reconciliation and trigger heavy re-renders leading to input lag. Drawing directly to the HTML5 2D Canvas context bypasses React's diffing engine, providing 60 FPS performance, while Socket.io efficiently pushes small coordinate deltas."
    },
    {
      category: "WebSockets",
      question: "What is the difference between a WebSocket payload and standard HTTP POST protocols?",
      answer: "A standard HTTP POST requires setting up an entire TCP handshake, sending heavy headers, responding, and immediately destroying the socket (monolithic request-response). WebSockets establish a single persistent socket connection, letting clients exchange small packets without additional headers, cutting roundtrip overhead to near zero."
    },
    {
      category: "Node.js",
      question: "How do typing indicators operate without overloading the network layer?",
      answer: "When a user types, we emit a 'typing' socket event. To optimize performance, we don't spam the server on every keystroke. The client raises a state flat on input. It cleans itself up using a setTimeout debounce timer which resets when typing stops. This limits emissions to change-points only."
    },
    {
      category: "WebSockets",
      question: "What happens when a group member temporarily loses internet connection?",
      answer: "Socket.io detects the loss of heartbeat, sets the client to 'disconnected', and places outgoing events in a buffer. The client triggers reconnection attempts automatically in the background. On reconnect, the user sends a 'join-room' hook to synchronize current chat logs and user indexes."
    },
    {
      category: "React.js",
      question: "How do you prevent infinite updates if a state change triggers a socket emit?",
      answer: "We separation-of-concern between local user-driven actions and server-driven broadcasts. For example, mouse drags trigger local canvas drawing and emit 'draw-stroke' to other rooms. Server broadcasts of the same coordinates are only drawn locally by receiving sockets, never re-emitted, preventing circular loops."
    }
  ];

  return (
    <div className="glass-panel border border-white/10 rounded-2xl overflow-hidden shadow-2xl h-full flex flex-col" id="presentation-guide">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-950/45 via-black/45 to-indigo-950/45 p-6 border-b border-white/10 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-indigo-500/15 text-indigo-300 text-xs px-2.5 py-1 rounded-full font-mono font-semibold tracking-wide border border-indigo-500/20">
              CLASSROOM PRESENTATION UTILITY
            </span>
            <span className="text-yellow-400 flex items-center gap-1 text-xs">
              <Sparkles className="w-3.5 h-3.5 fill-yellow-400" /> Auto-Prep Pack
            </span>
          </div>
          <h2 className="text-xl font-bold font-sans text-white tracking-tight">
            Academic Explanations & Study Guide
          </h2>
          <p className="text-slate-300 text-xs mt-0.5">
            Use this panel during your group demonstration to explain details and rehearse questions.
          </p>
        </div>
        <BookOpen className="w-8 h-8 text-indigo-305 animate-pulse hidden sm:block" />
      </div>

      {/* Tabs Selector */}
      <div className="bg-white/5 p-2 border-b border-white/10 flex gap-1">
        <button
          onClick={() => setActiveTab("architecture")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "architecture"
              ? "bg-indigo-500 text-white shadow-md shadow-indigo-650/15"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
          id="tab-architecture"
        >
          <Layers className="w-3.5 h-3.5" />
          System Architecture
        </button>
        <button
          onClick={() => setActiveTab("qa")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "qa"
              ? "bg-indigo-500 text-white shadow-md shadow-indigo-650/15"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
          id="tab-qa"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Professor Q&A Prep ({qaData.length})
        </button>
        <button
          onClick={() => setActiveTab("technologies")}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "technologies"
              ? "bg-indigo-500 text-white shadow-md shadow-indigo-650/15"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
          id="tab-tech"
        >
          <Cpu className="w-3.5 h-3.5" />
          The Technology Stack
        </button>
      </div>

      {/* Content Area */}
      <div className="p-5 overflow-y-auto flex-1 bg-transparent">
        {activeTab === "architecture" && (
          <div className="space-y-4 font-sans text-sm outline-none">
            {/* Step flow */}
            <div className="bg-white/5 p-4 border border-white/10 rounded-xl space-y-3">
              <h3 className="text-slate-205 font-bold flex items-center gap-1.5 text-xs tracking-wider uppercase">
                <RefreshCw className="w-3.5 h-3.5 text-indigo-300 animate-spin-slow" /> Real-time Data Sync loop
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center pt-2 text-center text-xs text-slate-300 font-mono">
                <div className="bg-indigo-950/40 border border-indigo-400/20 p-2 rounded-lg">
                  <div className="text-indigo-300 font-bold">1. React Client</div>
                  <div className="text-[10px] text-slate-400 mt-1">Interacts or draws</div>
                </div>
                <div className="flex justify-center text-indigo-400 font-bold rotate-90 sm:rotate-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <div className="bg-black/35 border border-indigo-500/25 p-2.5 rounded-lg col-span-1 shadow-lg shadow-indigo-500/5">
                  <div className="text-indigo-300 font-bold">2. Socket.io Event</div>
                  <div className="text-[10px] text-indigo-400/80 mt-1">WS Packet Emitter</div>
                </div>
                <div className="flex justify-center text-indigo-400 font-bold rotate-90 sm:rotate-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <div className="bg-emerald-950/40 border border-emerald-950/50 p-2 rounded-lg">
                  <div className="text-emerald-400 font-bold">3. Node.js backend</div>
                  <div className="text-[10px] text-slate-400 mt-1">Broadcasts to Room</div>
                </div>
              </div>
            </div>

            {/* Architecture description */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white/5 p-4 border border-white/10 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs">
                  <Server className="w-4 h-4" /> WebSockets vs HTTP Polling
                </div>
                <p className="text-slate-300 text-xs leading-relaxed">
                  Unlike traditional HTTP requests that pull data continuously via periodic AJAX intervals (which is highly CPU demanding and has severe latency), our <strong>Socket.io stream</strong> opens a single, permanent TCP pipeline. This bidirectional pipeline lets users stream drawings and chats within milliseconds.
                </p>
              </div>

              <div className="bg-white/5 p-4 border border-white/10 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                  <Code2 className="w-4 h-4" /> Multi-User Room Management
                </div>
                <p className="text-slate-300 text-xs leading-relaxed">
                  When a group member types a nickname/handle and selects a room, Socket.io registers them inside that channel. Any event like <code className="text-emerald-300 text-[10px] bg-slate-950 px-1 py-0.5 rounded">poll-vote</code>, <code className="text-emerald-300 text-[10px] bg-slate-950 px-1 py-0.5 rounded">draw-stroke</code> or <code className="text-emerald-300 text-[10px] bg-slate-950 px-1 py-0.5 rounded">send-message</code> is broadcast server-side purely to members of that specific namespace.
                </p>
              </div>
            </div>

            {/* Highlights of advanced features */}
            <div className="bg-indigo-950/20 border border-indigo-400/20 p-4 rounded-xl text-xs space-y-1 text-slate-300">
              <div className="font-semibold text-indigo-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-300" /> Features demonstrating real-time data sharing:
              </div>
              <ul className="list-disc pl-5 space-y-1 mt-1 text-slate-400">
                <li><strong>Interactive Poll Aggregation</strong>: Voting updates options using an order-authoritative loop, counting percentages instantly.</li>
                <li><strong>Live Collaborative Whiteboard</strong>: Synchronised mouse coordinates, brush radius and custom colors across all peer browser panels instantly.</li>
                <li><strong>Presence Indicators</strong>: Identifies active participants by handle, showing who is connected or joined/left live stream.</li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === "qa" && (
          <div className="space-y-3">
            <p className="text-slate-300 text-xs mb-2">
              💡 <strong>Presentation Tip:</strong> Click any vital card below to inspect its model answer. Make sure memory details match on the day of your demonstration!
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {qaData.map((pair, idx) => (
                <div 
                  key={idx} 
                  className={`border rounded-xl transition-all duration-200 cursor-pointer overflow-hidden ${
                    selectedQAIndex === idx 
                      ? "bg-white/10 border-indigo-400/40 shadow-md shadow-indigo-500/5 animate-shimmer" 
                      : "bg-white/5 border-white/5 hover:border-white/15 hover:bg-white/10"
                  }`}
                  onClick={() => setSelectedQAIndex(selectedQAIndex === idx ? null : idx)}
                >
                  <div className="p-3.5 flex items-start gap-3 justify-between">
                    <div className="space-y-1">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                        pair.category === 'Socket.io' ? 'bg-amber-950/35 text-amber-300 border-amber-500/20' :
                        pair.category === 'React.js' ? 'bg-cyan-950/35 text-cyan-300 border-cyan-500/20' :
                        pair.category === 'Node.js' ? 'bg-emerald-950/35 text-emerald-300 border-emerald-500/20' :
                        'bg-slate-950/80 text-indigo-300 border-indigo-500/25'
                      }`}>
                        {pair.category}
                      </span>
                      <h4 className="text-xs sm:text-sm font-semibold text-slate-200 mt-1">
                        {pair.question}
                      </h4>
                    </div>
                    <Eye className={`w-4 h-4 flex-shrink-0 mt-1.5 transition-colors ${selectedQAIndex === idx ? 'text-indigo-300' : 'text-slate-500'}`} />
                  </div>

                  {selectedQAIndex === idx && (
                    <div className="px-3.5 pb-4 pt-1 border-t border-white/10 bg-slate-950/50 text-xs text-slate-300 leading-relaxed font-sans select-all">
                      <div className="font-semibold text-indigo-300 mb-1 font-mono text-[10px] uppercase tracking-wider">Suggested Answer:</div>
                      {pair.answer}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "technologies" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* React Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-cyan-950/50 text-cyan-300 border border-cyan-500/20 flex items-center justify-center font-bold text-xs mb-3">
                    JSX
                  </div>
                  <h4 className="text-slate-200 font-bold text-sm">React.js Client</h4>
                  <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                    Provides our reactive component structure, rendering typing states, whiteboard pixel context, and chat listings securely. Captures live inputs fast with virtual DOM updates.
                  </p>
                </div>
                <div className="text-[10px] text-cyan-300 font-mono mt-3">React 19 + Vite</div>
              </div>

              {/* Node Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-emerald-950/50 text-emerald-300 border border-emerald-500/20 flex items-center justify-center font-bold text-xs mb-3 font-mono">
                    NJS
                  </div>
                  <h4 className="text-slate-200 font-bold text-sm">Node.js + Express</h4>
                  <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                    Our server environment. It binds TCP socket events, isolates group room namespaces in-memory, maintains chat rosters, and delivers robust health checks.
                  </p>
                </div>
                <div className="text-[10px] text-emerald-300 font-mono mt-3">Node 22 + Express 4</div>
              </div>

              {/* Socket.io */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-purple-950/50 text-purple-305 border border-purple-500/20 flex items-center justify-center font-bold text-xs mb-3">
                    SIO
                  </div>
                  <h4 className="text-slate-200 font-bold text-sm">Socket.io API</h4>
                  <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                    Provides socket pipeline integration, cross-device room logic, connection heartbeats with low packet footprints, and automatic fallback handshake checks.
                  </p>
                </div>
                <div className="text-[10px] text-purple-300 font-mono mt-3">Socket.io v4.x</div>
              </div>
            </div>

            {/* Live Metrics */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl">
              <span className="text-[10px] font-mono text-indigo-305 font-semibold block mb-1">CONNECTION METRIC CHECKLIST</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs mt-2 font-mono">
                <div className="bg-black/45 p-2 rounded-lg border border-white/5 shadow-inner">
                  <div className="text-slate-305 text-[10px]">Latency</div>
                  <div className="text-white font-bold mt-0.5">~1-5 ms</div>
                </div>
                <div className="bg-black/45 p-2 rounded-lg border border-white/5 shadow-inner">
                  <div className="text-slate-350 text-[10px]">Transport</div>
                  <div className="text-white font-bold mt-0.5">WebSocket</div>
                </div>
                <div className="bg-black/45 p-2 rounded-lg border border-white/5 shadow-inner">
                  <div className="text-slate-350 text-[10px]">Buffer</div>
                  <div className="text-white font-bold mt-0.5">Auto-Flush</div>
                </div>
                <div className="bg-black/45 p-2 rounded-lg border border-white/5 shadow-inner">
                  <div className="text-slate-350 text-[10px]">Fallback</div>
                  <div className="text-indigo-300 font-bold mt-0.5">HTTP Long-poll</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Presentation Footer */}
      <div className="bg-white/5 border-t border-white/10 px-5 py-3.5 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <Terminal className="text-indigo-300 w-3.5 h-3.5" /> Built for CS Classroom Real-Time Demonstrations
        </span>
        <span className="text-indigo-300 font-mono">
          Express.js Engine v4.x
        </span>
      </div>
    </div>
  );
}
