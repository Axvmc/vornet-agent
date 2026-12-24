import Link from "next/link";
import { ChatPanel } from "@/components/dashboard/ChatPanel";

const stats = [
  { label: "System Status", value: "96%", sub: "Network Healthy", bar: 96 },
  { label: "Device Uptime", value: "95%", sub: "healthy", bar: 95 },
];

const alerts = [
  { id: 1, severity: "Critical", text: "Optical Rx Power Low — core-router-01 Gi0/1" },
  { id: 2, severity: "Major", text: "High Latency — branch-bandung-01" },
  { id: 3, severity: "Major", text: "CRC Errors Increasing — core-router-01 Gi0/1" },
  { id: 4, severity: "Info", text: "Firmware Update Available — switch-access-02" },
];

const dot = (sev: string) =>
  sev === "Critical" ? "bg-red-500" : sev === "Major" ? "bg-yellow-500" : "bg-green-500";

export default function OverviewPage() {
  return (
    <div className="p-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Kolom kiri: stats + chat panel */}
        <div className="flex flex-col gap-4 lg:col-span-1">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">{s.label}</p>
              <p className="text-3xl font-bold text-green-600">{s.value}</p>
              <p className="text-xs text-neutral-400">{s.sub}</p>
              <div className="mt-2 h-1.5 w-full rounded bg-neutral-100">
                <div className="h-1.5 rounded bg-green-500" style={{ width: `${s.bar}%` }} />
              </div>
            </div>
          ))}

          {/* Chat panel nempel di bawah Device Uptime */}
          <div className="min-h-[320px] flex-1">
            <ChatPanel />
          </div>
        </div>

        {/* Kolom kanan: topology + active alert */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Topology</h2>
              <Link href="/dashboard/topology" className="text-xs text-red-600 hover:underline">
                Lihat detail →
              </Link>
            </div>
            <div className="relative mt-3 h-64 rounded-lg border border-dashed border-neutral-300 bg-neutral-50">
              <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs">
                Internet / Cloud
              </div>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-center text-xs font-semibold">
                core-router-01
                <div className="text-[10px] font-normal text-neutral-400">HQ · core</div>
              </div>
              <div className="absolute left-8 bottom-6 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold">
                branch-bandung-01
              </div>
              <div className="absolute right-8 bottom-6 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold">
                switch-access-02
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">ACTIVE ALERT</h2>
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                {alerts.length}
              </span>
            </div>
            <ul className="mt-3 divide-y divide-neutral-100">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className={`inline-block h-2 w-2 rounded-full ${dot(a.severity)}`} />
                  <span className="text-neutral-700">{a.text}</span>
                  <span className="ml-auto text-xs text-neutral-400">{a.severity}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}