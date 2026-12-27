"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Node = {
  id: string;
  name: string;
  ip: string;
  vendor: string;
  site: string;
  status: string;
  device_type: string;
};
type LinkRow = { source: string; target: string };

const NODE_W = 180;
const NODE_H = 88;

export default function TopologyPage() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/topology", { cache: "no-store" });
      const data = await res.json();
      setNodes(data.nodes ?? []);
      setLinks(data.links ?? []);
    } catch (e) {
      console.error("Load topology error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, tick]);

  // Layout: hub di atas, device lain di bawah
  const hub = nodes.find((n) => n.name.toLowerCase().includes("core")) || nodes[0];
  const others = nodes.filter((n) => n.id !== hub?.id);

  const W = 1000;
  const H = 520;

  const hubX = W / 2;
  const hubY = 90;

  function positionOf(id: string) {
    if (id === hub?.id) return { x: hubX - NODE_W / 2, y: hubY - NODE_H / 2 };
    const idx = others.findIndex((n) => n.id === id);
    if (idx === -1) return { x: W / 2 - NODE_W / 2, y: H / 2 - NODE_H / 2 };

    const count = others.length;
    const spacing = Math.min(260, (W - 200) / Math.max(1, count));
    const totalW = spacing * (count - 1);
    const startX = (W - totalW) / 2 - NODE_W / 2;
    return {
      x: startX + idx * spacing,
      y: 360 - NODE_H / 2,
    };
  }

  function edgePath(a: Node, b: Node) {
    const pa = positionOf(a.id);
    const pb = positionOf(b.id);
    const x1 = pa.x + NODE_W / 2;
    const y1 = pa.y + NODE_H;
    const x2 = pb.x + NODE_W / 2;
    const y2 = pb.y;
    const midY = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
  }

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Interface Topology</h1>
          <p className="text-xs text-neutral-500">
            Peta perangkat jaringan (live dari Neon) · auto-update saat device bertambah/hapus
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTick((t) => t + 1)}
            className="rounded-full border px-3 py-1.5 text-xs hover:bg-neutral-50"
          >
            Refresh
          </button>
          <Link
            href="/dashboard/devices"
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            + Kelola Devices
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white">
        {loading ? (
          <p className="p-6 text-xs text-neutral-400">Memuat topologi...</p>
        ) : nodes.length === 0 ? (
          <p className="p-6 text-center text-xs text-neutral-400">
            Belum ada perangkat. Tambah dari halaman Devices.
          </p>
        ) : (
          <div className="relative w-full overflow-x-auto">
            <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[800px]" style={{ width: "100%", height: H }}>
              {/* EDGES */}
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
                    strokeWidth="2"
                  />
                );
              })}

              {/* NODES */}
              {nodes.map((n) => {
                const pos = positionOf(n.id);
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
                      strokeWidth="1.5"
                    />
                    <text
                      x={pos.x + NODE_W / 2}
                      y={pos.y + 26}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill="#171717"
                    >
                      {n.name}
                    </text>
                    <text
                      x={pos.x + NODE_W / 2}
                      y={pos.y + 44}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#737373"
                    >
                      {n.device_type} · {n.site}
                    </text>
                    <text
                      x={pos.x + NODE_W / 2}
                      y={pos.y + 60}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#a3a3a3"
                      fontFamily="ui-monospace, monospace"
                    >
                      {n.ip}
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
                      fontSize="9"
                      fontWeight="700"
                      fill={up ? "#065f46" : warn ? "#92400e" : "#991b1b"}
                    >
                      {n.status}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}