import React, { useRef, useState, useEffect } from "react";
import { Socket } from "socket.io-client";
import { WhiteboardLine } from "../types";
import { 
  Palette, 
  Trash2, 
  Info,
  MousePointer, 
  Sparkles,
  MoveUpLeft
} from "lucide-react";

interface LiveWhiteboardProps {
  socket: Socket | null;
  roomName: string;
  initialDrawings: WhiteboardLine[];
}

const BRUSH_COLORS = [
  { name: "Teal Glow", hex: "#0dd5ca" },
  { name: "Neon Emerald", hex: "#10b981" },
  { name: "Ruby Sunset", hex: "#f43f5e" },
  { name: "Amber Sparks", hex: "#f59e0b" },
  { name: "Cosmic Blue", hex: "#ec4899" },
  { name: "Pure Chalk", hex: "#f8fafc" },
];

const BRUSH_RADII = [
  { name: "Fine", value: 3 },
  { name: "Medium", value: 6 },
  { name: "Broad", value: 12 },
  { name: "Chalk", value: 20 },
];

export default function LiveWhiteboard({ socket, roomName, initialDrawings }: LiveWhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#0dd5ca");
  const [brushRadius, setBrushRadius] = useState(6);
  const [activeUsersDrawingCount, setActiveUsersDrawingCount] = useState(0);

  // Keep a ref of local ongoing stroke points, to stream on MouseUp
  const currentLinePointsRef = useRef<number[]>([]);

  // Fixed coordinates resolution
  const BACKING_WIDTH = 800;
  const BACKING_HEIGHT = 450;

  // Draw a complete single line on canvas
  const drawLineOnCanvas = (line: WhiteboardLine, ctx: CanvasRenderingContext2D) => {
    if (line.points.length < 2) return;
    
    ctx.beginPath();
    ctx.strokeStyle = line.brushColor;
    ctx.lineWidth = line.brushRadius;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    ctx.moveTo(line.points[0], line.points[1]);
    for (let i = 2; i < line.points.length; i += 2) {
      ctx.lineTo(line.points[i], line.points[i + 1]);
    }
    ctx.stroke();
  };

  // Redraw the entire drawing history
  const redrawAllLocalHistory = (drawings: WhiteboardLine[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Reset canvas with semi-ambient slate backing grid
    ctx.fillStyle = "#020617"; // tailwind slate-950
    ctx.fillRect(0, 0, BACKING_WIDTH, BACKING_HEIGHT);

    // Draw subtle grid dots to make it look like a professional tech sketchboard!
    ctx.fillStyle = "#1e293b"; // slate-800
    for (let x = 20; x < BACKING_WIDTH; x += 40) {
      for (let y = 20; y < BACKING_HEIGHT; y += 40) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Redraw all lines
    drawings.forEach((line) => {
      drawLineOnCanvas(line, ctx);
    });
  };

  // Setup canvas drawing context on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = BACKING_WIDTH;
    canvas.height = BACKING_HEIGHT;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    contextRef.current = ctx;

    redrawAllLocalHistory(initialDrawings);
  }, [initialDrawings]);

  // Handle Socket.io events for drawing synchronization
  useEffect(() => {
    if (!socket) return;

    const handleDrawStroke = (newLine: WhiteboardLine) => {
      const ctx = contextRef.current;
      if (ctx) {
        drawLineOnCanvas(newLine, ctx);
      }
    };

    const handleClearCanvas = () => {
      redrawAllLocalHistory([]);
    };

    socket.on("draw-stroke-received", handleDrawStroke);
    socket.on("canvas-cleared", handleClearCanvas);

    return () => {
      socket.off("draw-stroke-received", handleDrawStroke);
      socket.off("canvas-cleared", handleClearCanvas);
    };
  }, [socket, initialDrawings]);

  // Translate client coordinates (clientX, clientY) -> Fixed grid space (800x450)
  const getProportionalCoordinates = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * BACKING_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * BACKING_HEIGHT;

    return { x, y };
  };

  // Drawing mouse handlers
  const startDrawing = (clientX: number, clientY: number) => {
    const coords = getProportionalCoordinates(clientX, clientY);
    if (!coords) return;

    setIsDrawing(true);
    currentLinePointsRef.current = [coords.x, coords.y];

    const ctx = contextRef.current;
    if (ctx) {
      ctx.beginPath();
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushRadius;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(coords.x, coords.y);
    }
  };

  const drawProgress = (clientX: number, clientY: number) => {
    if (!isDrawing) return;

    const coords = getProportionalCoordinates(clientX, clientY);
    if (!coords) return;

    const ctx = contextRef.current;
    if (ctx) {
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    }

    currentLinePointsRef.current.push(coords.x, coords.y);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const points = currentLinePointsRef.current;
    if (points.length >= 2 && socket) {
      const strokeLine: WhiteboardLine = {
        id: "stroke_" + Math.random().toString(36).substring(2, 9),
        brushColor,
        brushRadius,
        points,
      };

      // Emit to server to sync group members in room
      socket.emit("draw-stroke", strokeLine);
    }
    currentLinePointsRef.current = [];
  };

  const handleClearRequest = () => {
    if (socket) {
      socket.emit("clear-canvas");
    }
  };

  return (
    <div className="glass-panel border border-white/10 rounded-2xl overflow-hidden shadow-xl flex flex-col h-full" id="realtime-whiteboard">
      {/* Board Controls Bar */}
      <div className="bg-white/5 p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-indigo-305" />
          <div>
            <h3 className="text-sm font-bold text-white font-sans leading-none">Shared Room Whiteboard</h3>
            <span className="text-[10px] text-slate-400 font-mono">Syncing live inside #{roomName}</span>
          </div>
        </div>

        {/* Brush Options Menu */}
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Colors Selection Panel */}
          <div className="flex items-center gap-1.5 bg-black/30 px-2 py-1.5 rounded-lg border border-white/10">
            {BRUSH_COLORS.map((color) => (
              <button
                key={color.hex}
                onClick={() => setBrushColor(color.hex)}
                className={`w-5 h-5 rounded-full transition-all duration-150 relative cursor-pointer ${
                  brushColor === color.hex ? "ring-2 ring-indigo-400 scale-110" : "hover:scale-105"
                }`}
                style={{ backgroundColor: color.hex }}
                title={color.name}
              />
            ))}
          </div>

          {/* Slices brush widths */}
          <div className="flex items-center gap-1 bg-black/30 p-1 rounded-lg border border-white/10 text-xs text-slate-400">
            {BRUSH_RADII.map((size) => (
              <button
                key={size.value}
                onClick={() => setBrushRadius(size.value)}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  brushRadius === size.value 
                    ? "bg-indigo-500 text-white font-semibold" 
                    : "hover:text-slate-250"
                }`}
              >
                {size.name}
              </button>
            ))}
          </div>

          {/* Action Eraser/Trash */}
          <button
            onClick={handleClearRequest}
            title="Wipe canvas for all group members"
            className="flex items-center gap-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-250 border border-rose-500/20 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer backdrop-blur-sm"
            id="clear-canvas-btn"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Wipe Board
          </button>
        </div>
      </div>

      {/* Canvas Draw Workspace */}
      <div className="flex-1 bg-black/40 p-4 relative overflow-hidden flex items-center justify-center min-h-[250px]">
        <canvas
          ref={canvasRef}
          className="whiteboard-canvas rounded-xl border border-white/10 shadow-inner w-full max-w-full aspect-[16/9] bg-slate-950"
          onMouseDown={(e) => startDrawing(e.clientX, e.clientY)}
          onMouseMove={(e) => drawProgress(e.clientX, e.clientY)}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}

          onTouchStart={(e) => {
            if (e.touches.length > 0) {
              startDrawing(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length > 0) {
              drawProgress(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchEnd={stopDrawing}
        />

        {/* Floating guidance */}
        <div className="absolute bottom-6 left-6 pointer-events-none bg-black/60 border border-white/10 px-3 py-2 rounded-lg text-[10px] text-slate-300 font-mono flex items-center gap-1.5 shadow-lg max-w-[80%] backdrop-blur-md">
          <Info className="w-3.5 h-3.5 text-indigo-300 flex-shrink-0" />
          <span>Interactive Grid: Touch & drag your fingertip or pointer to sketch collaboratively!</span>
        </div>
      </div>
    </div>
  );
}
