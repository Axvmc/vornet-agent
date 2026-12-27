"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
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
type Pos = { x: number; y: number };

const NODE_W = 180;
const NODE_H = 88;
const W = 1000;
const H = 520;
const STORAGE_KEY = "vornet_topology_positions_v1";

// Hitung posisi default persis seperti layout gambar
function computeDefaultPositions(list: Node[]): Record<string, Pos> {
  const out: Record<string, Pos> = {};
  if (list.length === 0) return out;

  const hub = list.find((n) => n.name.toLowerCase().includes("core")) || list[0];
  const others = list.filter((n) => n.id !== hub.id);

  // Hub di atas tengah (sama seperti gambar)
  out[hub.id] = { x: W / 2 - NODE_W / 2, y: 90 - NODE_H / 2 };

  // Anak di bawah, spacing 260, center
  const count = others.length;
  const spacing = Math.min(260, (W - 200) / Math.max(1, count));
  const totalW = spacing * (count - 1);
  const startX = (W - totalW) / 2 - NODE_W / 2;

  others.forEach((n, idx) => {
    out[n.id] = {
      x: startX + idx * spacing,
      y: 360 - NODE_H / 2,
    };
  });

  return out;
}

export default function TopologyPage() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [positions, setPositions] = useState<Record<string, Pos>>({});
  const [defaultPositions, setDefaultPositions] = useState<Record<string, Pos>>({});
  const dragging = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/topology", { cache: "no-store" });
      const data = await res.json();
      const list: Node[] = data.nodes ?? [];
      setNodes(list);
      setLinks(data.links ?? []);

      // 1. Posisi default dihitung dari API
      const def = computeDefaultPositions(list);
      setDefaultPositions(def);

      // 2. Ambil posisi tersimpan dari localStorage (hasil drag user)
      let saved: Record<string, Pos> = {};
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) saved = JSON.parse(raw);
      } catch {
        saved = {};
      }

      // 3. Gabungkan: pakai saved kalau ada, kalau belum pakai default
      const merged: Record<string, Pos> = {};
      list.forEach((n) => {
        merged[n.id] = saved[n.id] ?? def[n.id];
      });
      setPositions(merged);
    } catch (e) {
      console.error("Load topology error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Deteksi apakah ada node yang posisinya beda dari default
  const isModified = nodes.some((n) => {
    const p = positions[n.id];
    const d = defaultPositions[n.id];
    if (!p || !d) return false;
    return Math.abs(p.x - d.x) > 1 || Math.abs(p.y - d.y) > 1;
  });

  // Drag handlers
  function onMouseDown(e: React.MouseEvent, id: string) {
    e.preventDefault();
    dragging.current = id;
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!dragging.current || !svgRef.current) return;
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const x = (e.clientX - rect.left) * scaleX - NODE_W / 2;
    const y = (e.clientY - rect.top) * scaleY - NODE_H / 2;

    setPositions((p) => ({ ...p, [dragging.current!]: { x, y } }));
  }

  function onMouseUp() {
    if (!dragging.current) return;
    dragging.current = null;
    // Simpan posisi ke localStorage setiap selesai drag
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
    } catch {
      // ignore
    }
  }

  function resetPositions() {
    setPositions(defaultPositions);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  function edgePath(a: Node, b: Node) {
    const pa = positions[a.id];
    const pb = positions[b.id];
    if (!pa || !pb) return "";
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
            Peta perangkat jaringan (live dari Neon) · geser node untuk mengatur layout
          </p>
        </div>
        <div className="flex gap-2">
          {isModified && (
            <button
              onClick={resetPositions}
              className="rounded-full border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-700 hover:bg-orange-100"
            >
              Reset Posisi
            </button>
          )}
          <button
            onClick={load}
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
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="min-w-[800px]"
              style={{ width: "100%", height: H, userSelect: "none" }}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseUp}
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
                    strokeWidth="2"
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
                  <g
                    key={n.id}
                    onMouseDown={(e) => onMouseDown(e, n.id)}
                    style={{ cursor: "grab" }}
                  >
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