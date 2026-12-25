import Link from "next/link";

type Interface = {
  device: string;
  port: string;
  mode: "trunk" | "access";
  status: "up" | "down";
  desc: string;
  rx: number;
  util: number;
  speed: string;
};

const interfaces: Interface[] = [
  { device: "core-router-01", port: "Gi0/0", mode: "trunk", status: "up", desc: "Uplink to ISP", rx: 0, util: 12, speed: "1G" },
  { device: "core-router-01", port: "Gi0/1", mode: "trunk", status: "up", desc: "Trunk to Distribution", rx: 2, util: 45, speed: "1G" },
  { device: "core-router-01", port: "Fa0/1", mode: "access", status: "down", desc: "-", rx: 0, util: 0, speed: "100M" },
  { device: "branch-bandung-01", port: "Gi0/0", mode: "access", status: "up", desc: "WAN Uplink", rx: 15, util: 80, speed: "1G" },
  { device: "switch-access-02", port: "Gi0/1", mode: "trunk", status: "up", desc: "Downlink to PC", rx: 1, util: 22, speed: "1G" },
];

export default function DevicesPage() {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Devices — Interfaces</h1>
        <p className="text-sm text-neutral-500">
          Daftar interface perangkat jaringan (data dummy — akan diganti dari API).
        </p>
      </div>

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
              <th className="px-4 py-2">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {interfaces.map((i) => (
              <tr key={`${i.device}-${i.port}`} className="border-t border-neutral-100">
                <td className="px-4 py-2 font-medium">
                  <Link
                    href={`/dashboard/devices/${i.device}`}
                    className="text-red-600 hover:underline"
                  >
                    {i.device}
                  </Link>
                </td>
                <td className="px-4 py-2 font-mono text-xs">{i.port}</td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      i.status === "up"
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {i.status}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      i.mode === "trunk"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-neutral-100 text-neutral-700"
                    }`}
                  >
                    {i.mode}
                  </span>
                </td>
                <td className="px-4 py-2 text-neutral-600">{i.desc}</td>
                <td className="px-4 py-2">{i.rx}</td>
                <td className="px-4 py-2">{i.util}%</td>
                <td className="px-4 py-2">{i.speed}</td>
                <td className="px-4 py-2">
                  <Link
                    href={`/dashboard/devices/${i.device}`}
                    className="rounded-md border border-neutral-300 px-2 py-1 text-xs font-medium hover:bg-neutral-100"
                  >
                    Investigate
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}