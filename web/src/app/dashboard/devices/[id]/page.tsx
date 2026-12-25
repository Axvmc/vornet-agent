import Link from "next/link";

type Iface = {
  port: string;
  status: "up" | "down";
  mode: "trunk" | "access";
  desc: string;
  rx: number;
  util: number;
  speed: string;
};

const devices: Record<string, { site: string; vendor: string; configVersion: string; interfaces: Iface[] }> = {
  "core-router-01": {
    site: "HQ",
    vendor: "cisco_ios",
    configVersion: "v12",
    interfaces: [
      { port: "Gi0/0", status: "up", mode: "trunk", desc: "Uplink to ISP", rx: 0, util: 12, speed: "1G" },
      { port: "Gi0/1", status: "up", mode: "trunk", desc: "Trunk to Distribution", rx: 2, util: 45, speed: "1G" },
      { port: "Fa0/1", status: "down", mode: "access", desc: "-", rx: 0, util: 0, speed: "100M" },
    ],
  },
  "branch-bandung-01": {
    site: "Bandung",
    vendor: "cisco_ios",
    configVersion: "v5",
    interfaces: [
      { port: "Gi0/0", status: "up", mode: "access", desc: "WAN Uplink", rx: 15, util: 80, speed: "1G" },
    ],
  },
  "switch-access-02": {
    site: "HQ",
    vendor: "cisco_ios",
    configVersion: "v3",
    interfaces: [
      { port: "Gi0/1", status: "up", mode: "trunk", desc: "Downlink to PC", rx: 1, util: 22, speed: "1G" },
    ],
  },
};

export default async function DeviceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const device = devices[id] ?? null;

  if (!device) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">Device tidak ditemukan</h1>
        <p className="text-sm text-neutral-500">ID: {params.id}</p>
        <Link href="/dashboard/devices" className="mt-4 inline-block text-red-600 hover:underline">
          ← Kembali ke Devices
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{params.id}</h1>
          <p className="text-sm text-neutral-500">
            {device.site} · {device.vendor} · config {device.configVersion}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/dashboard/chat?prompt=${encodeURIComponent(`investigasi kesehatan ${params.id}`)}`}
            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Investigate with AI
          </Link>
          <button
            className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium hover:bg-neutral-100"
            title="Dummy — nanti sambung ke tool Auto-Fix"
          >
            Auto-Fix
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white">
        <div className="border-b border-neutral-200 px-4 py-3">
          <h2 className="text-sm font-semibold">Interfaces</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-neutral-500">
            <tr>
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
            {device.interfaces.map((i) => (
              <tr key={i.port} className="border-t border-neutral-100">
                <td className="px-4 py-2 font-mono text-xs">{i.port}</td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      i.status === "up" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {i.status}
                  </span>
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

      <Link href="/dashboard/devices" className="text-sm text-red-600 hover:underline">
        ← Kembali ke Devices
      </Link>
    </div>
  );
}