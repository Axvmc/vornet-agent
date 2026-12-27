export type TopoNode = {
  id: string;
  name: string;
  ip?: string;
  vendor?: string;
  site?: string;
  status?: string;
  device_type?: string;
};

export type Pos = { x: number; y: number };

export const NODE_W = 180;
export const NODE_H = 88;
export const TOPO_W = 1000;
export const TOPO_H = 520;
export const STORAGE_KEY = "vornet_topology_positions_v1";

export function computeDefaultPositions(list: TopoNode[]): Record<string, Pos> {
  const out: Record<string, Pos> = {};
  if (!list.length) return out;

  const hub = list.find((n) => n.name.toLowerCase().includes("core")) || list[0];
  const others = list.filter((n) => n.id !== hub.id);

  out[hub.id] = { x: TOPO_W / 2 - NODE_W / 2, y: 90 - NODE_H / 2 };

  const count = others.length;
  const spacing = Math.min(260, (TOPO_W - 200) / Math.max(1, count));
  const totalW = spacing * (count - 1);
  const startX = (TOPO_W - totalW) / 2 - NODE_W / 2;

  others.forEach((n, idx) => {
    out[n.id] = { x: startX + idx * spacing, y: 360 - NODE_H / 2 };
  });

  return out;
}

export function loadSavedPositions(): Record<string, Pos> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function savePositions(pos: Record<string, Pos>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // ignore
  }
}

export function clearSavedPositions() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function mergePositions(
  nodes: TopoNode[],
  saved: Record<string, Pos>
): Record<string, Pos> {
  const def = computeDefaultPositions(nodes);
  const out: Record<string, Pos> = {};
  nodes.forEach((n) => {
    out[n.id] = saved[n.id] ?? def[n.id];
  });
  return out;
}