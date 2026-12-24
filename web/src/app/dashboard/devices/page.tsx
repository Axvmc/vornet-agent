const interfaces = [
  { device: "core-router-01", port: "Gi0/0", status: "up", mode: "trunk", desc: "Uplink to ISP", rx: 0, util: 12, speed: "1G" },
  { device: "core-router-01", port: "Gi0/1", status: "up", mode: "trunk", desc: "Trunk to Distribution", rx: 2, util: 45, speed: "1G" },
  { device: "core-router-01", port: "Fa0/1", status: "down", mode: "access", desc: "-", rx: 0, util: 0, speed: "100M" },
  { device: "branch-bandung-01", port: "Gi0/0", status: "up", mode: "access", desc: "WAN Uplink", rx: 15, util: 80, speed: "1G" },
];

export default function DevicesPage() {
  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Devices — Interfaces</h1>
      <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-4 py-2">Device</th>
              <th className="px-4 py-2">Port</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Mode</th>
              <th className="px-4 py-2">Description</th>
              <th className="px-4 py-2">RX Errors</th>
              <th className="px-4 py-2">Util</th>
              <th className="px-4 py-2">Speed</th>
            </tr>
          </thead>
          <tbody>
            {interfaces.map((i) => (
              <tr key={`${i.device}-${i.port}`} className="border-t border-neutral-100">
                <td className="px-4 py-2 font-medium">{i.device}</td>
                <td className="px-4 py-2 font-mono text-xs">{i.port}</td>
                <td className="px-4 py-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    i.status === "up" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                  }`}>{i.status}</span>
                </td>
                <td className="px-4 py-2">{i.mode}</td>
                <td className="px-4 py-2 text-neutral-600">{i.desc}</td>
                <td className="px-4 py-2">{i.rx}</td>
                <td className="px-4 py-2">{i.util}%</td>
                <td className="px-4 py-2">{i.speed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}