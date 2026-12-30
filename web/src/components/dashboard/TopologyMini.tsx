"use client";

import { useEffect, useState } from "react";
import {
  NODE_W,
  NODE_H,
  TOPO_W,
  TOPO_H,
  loadSavedPositions,
  mergePositions,
  type TopoNode,
  type Pos,
} from "@/lib/topology-positions";

type LinkRow = { source: string; target: string };

export function TopologyMini() {
  const [nodes, setNodes] = useState<TopoNode[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [positions, setPositions] = useState<Record<string, Pos>>({});
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/topology", { cache: "no-store" });
      const data = await res.json();
      const list: TopoNode[] = data.nodes ?? [];
      setNodes(list);
      setLinks(data.links ?? []);
      setPositions(mergePositions(list, loadSavedPositions()));
    } catch (e) {
      console.error("TopologyMini load error:", e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();

    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onFocus);
    };
  }, []);

  function edgePath(a: TopoNode, b: TopoNode) {
    const pa = positions[a.id];
    const pb = positions[b.id];
    if (!pa || !pb) return "";

    const ax = pa.x + NODE_W / 2;
    const ay = pa.y + NODE_H / 2;
    const bx = pb.x + NODE_W / 2;
    const by = pb.y + NODE_H / 2;

    const dx = bx - ax;
    const dy = by - ay;

    let x1 = ax, y1 = ay, x2 = bx, y2 = by;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) {
        x1 = pa.x + NODE_W;
        x2 = pb.x;
      } else {
        x1 = pa.x;
        x2 = pb.x + NODE_W;
      }
      y1 = ay;
      y2 = by;

      const midX = (x1 + x2) / 2;
      return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
    } else {
      if (dy > 0) {
        y1 = pa.y + NODE_H;
        y2 = pb.y;
      } else {
        y1 = pa.y;
        y2 = pb.y + NODE_H;
      }
      x1 = ax;
      x2 = bx;

      const midY = (y1 + y2) / 2;
      return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    }
  }

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <p className="text-xs text-neutral-400">Memuat topologi...</p>
      </div>
    );
  }
  if (nodes.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <p className="text-xs text-neutral-400">Belum ada perangkat.</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${TOPO_W} ${TOPO_H}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {links.map((l, i) => {
          const a = nodes.find((n) => n.id === l.source);
          const b = nodes.find((n) => n.id === l.target);
          if (!a || !b) return null;
          return (
            <path
              key={i}
              d={edgePath(a, b)}
              fill="none"
              stroke="#d4d4d8"
              strokeWidth={2}
              pointerEvents="none"
            />
          );
        })}

        {nodes.map((n) => {
          const pos = positions[n.id];
          if (!pos) return null;
          const up = n.status === "up";
          const warn = n.status === "warning";
          return (
            <g key={n.id}>
              <rect
                x={pos.x}
                y={pos.y}
                width={NODE_W}
                height={NODE_H}
                rx={14}
                ry={14}
                fill="#ffffff"
                stroke={up ? "#10b981" : warn ? "#f59e0b" : "#ef4444"}
                strokeWidth={1.5}
              />
              <text
                x={pos.x + NODE_W / 2}
                y={pos.y + 26}
                textAnchor="middle"
                fontSize={13}
                fontWeight={700}
                fill="#171717"
              >
                {n.name}
              </text>
              <text
                x={pos.x + NODE_W / 2}
                y={pos.y + 44}
                textAnchor="middle"
                fontSize={10}
                fill="#737373"
              >
                {n.device_type} · {n.site}
              </text>
              <rect
                x={pos.x + NODE_W / 2 - 26}
                y={pos.y + 66}
                width={52}
                height={16}
                rx={8}
                fill={up ? "#d1fae5" : warn ? "#fef3c7" : "#fee2e2"}
              />
              <text
                x={pos.x + NODE_W / 2}
                y={pos.y + 78}
                textAnchor="middle"
                fontSize={9}
                fontWeight={700}
                fill={up ? "#065f46" : warn ? "#92400e" : "#991b1b"}
              >
                {n.status}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}