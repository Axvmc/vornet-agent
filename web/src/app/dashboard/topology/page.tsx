const nodes = [
  { id: "core-router-01", label: "core-router-01", sub: "Core Router · HQ", x: "50%", y: "15%" },
  { id: "switch-access-02", label: "switch-access-02", sub: "Access Switch · HQ", x: "25%", y: "50%" },
  { id: "branch-bandung-01", label: "branch-bandung-01", sub: "Branch Router · Bandung", x: "75%", y: "50%" },
];

export default function TopologyPage() {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Interface Topology</h1>
        <p className="text-sm text-neutral-500">Peta perangkat jaringan (versi statis).</p>
      </div>

      <div className="relative h-[420px] w-full rounded-xl border border-neutral-200 bg-white">
        {/* Cloud Internet */}
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-neutral-300 bg-neutral-50 px-4 py-1 text-xs font-medium text-neutral-600">
          Internet / Cloud
        </div>

        {/* Nodes */}
        {nodes.map((n) => (
          <div
            key={n.id}
            style={{ left: n.x, top: n.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-center shadow-sm"
          >
            <p className="text-xs font-semibold text-neutral-800">{n.label}</p>
            <p className="text-[10px] text-neutral-400">{n.sub}</p>
            <span className="mt-1 inline-block rounded-full bg-green-100 px-1.5 text-[10px] font-semibold text-green-700">
              up
            </span>
          </div>
        ))}

        {/* Garis koneksi (SVG sederhana) */}
        <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <line x1="50%" y1="15%" x2="50%" y2="32%" stroke="#d4d4d4" strokeWidth="1.5" />
          <line x1="25%" y1="50%" x2="50%" y2="32%" stroke="#d4d4d4" strokeWidth="1.5" />
          <line x1="75%" y1="50%" x2="50%" y2="32%" stroke="#d4d4d4" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}