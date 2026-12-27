"use client";
import { SshRegisterModal, RegisterableDevice } from "./SshRegisterModal";
import { KeyRound, ShieldCheck, ShieldAlert } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

const Terminal = dynamic(() => import("./XtermTerminal"), { ssr: false });

type Device = {
  id: string;
  name: string;
  ip: string;
  vendor: string;
  site: string;
  status: string;
  ssh_host?: string | null;
  ssh_port?: number | null;
  ssh_user?: string | null;
  ssh_registered?: boolean | null;
  ssh_registered_at?: string | null;
  ssh_last_test_ok?: boolean | null;
  device_type?: string;
};

type InterfaceRow = {
  id: number;
  device_id: string;
  device_name: string;
  port: string;
  status: string;
  mode: string;
  description: string;
  rx_errors: number;
  util: number;
  speed: string;
};

export function DevicesClient() {
  const router = useRouter();
  const [devices, setDevices] = useState<Device[]>([]);
  const [interfaces, setInterfaces] = useState<InterfaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [sshDevice, setSshDevice] = useState<Device | null>(null);
  const [registeringDevice, setRegisteringDevice] = useState<RegisterableDevice | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/devices", { cache: "no-store" });
      const data = await res.json();
      setDevices(data.devices ?? []);
      setInterfaces(data.interfaces ?? []);
    } catch (e) {
      console.error("Load devices error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function deleteDevice(deviceId: string, deviceName: string) {
    const confirmed = window.confirm(
      `Hapus perangkat "${deviceName}"?\n\nSemua interface, config snapshot, alert, dan tiket terkait akan ikut terhapus. Tindakan ini tidak bisa dibatalkan.`
    );
    if (!confirmed) return;

    setDeletingId(deviceId);
    try {
      const res = await fetch(`/api/devices/${deviceId}`, { method: "DELETE" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert(j.error || "Gagal menghapus perangkat");
        return;
      }
      await load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Network error");
    } finally {
      setDeletingId(null);
    }
  }

  async function unregisterSsh(dev: Device) {
    const ok = window.confirm(
      `Unregister SSH untuk "${dev.name}"?\n\nKredensial SSH akan dihapus dan AI Agent tidak bisa akses device sampai di-register ulang.`
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/devices/${dev.id}/ssh/unregister`, { method: "POST" });
      if (res.ok) await load();
    } catch {}
  }

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Devices — Interfaces</h1>
          <p className="text-xs text-neutral-500">
            Daftar interface perangkat jaringan · data live dari Neon API
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={load}
            className="rounded-full border px-3 py-1.5 text-xs hover:bg-neutral-50"
          >
            Refresh
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            + Tambah Perangkat
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-neutral-50 text-[10px] uppercase text-neutral-500">
            <tr>
              <th className="px-3 py-2">Device</th>
              <th className="px-3 py-2">Port</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">SSH</th>
              <th className="px-3 py-2">Mode</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">RX Errors</th>
              <th className="px-3 py-2">Util</th>
              <th className="px-3 py-2">Speed</th>
              <th className="px-3 py-2">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className="p-4 text-center text-neutral-400">
                  Memuat...
                </td>
              </tr>
            ) : interfaces.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-4 text-center text-neutral-400">
                  Belum ada interface. Tambah perangkat dulu.
                </td>
              </tr>
            ) : (
              interfaces.map((it) => {
                const dev = devices.find((d) => d.id === it.device_id);
                const isDeleting = deletingId === it.device_id;
                const sshReg = !!dev?.ssh_registered;
                return (
                  <tr key={it.id} className="border-b last:border-0 hover:bg-neutral-50">
                    <td className="px-3 py-2 font-medium text-red-600">
                      {it.device_name}
                    </td>
                    <td className="px-3 py-2 font-mono">{it.port}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          it.status === "up"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {it.status}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {sshReg ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                          title={dev?.ssh_registered_at ? `Registered at ${new Date(dev.ssh_registered_at).toLocaleString("id-ID")}` : "SSH registered"}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          SSH ✓
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500"
                          title="Belum ada akses SSH — AI Agent tidak bisa menjalankan perintah di device ini"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          No SSH
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${
                          it.mode === "trunk"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-neutral-100 text-neutral-700"
                        }`}
                      >
                        {it.mode}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-neutral-600">
                      {it.description || "-"}
                    </td>
                    <td className="px-3 py-2 font-mono">{it.rx_errors}</td>
                    <td className="px-3 py-2 font-mono">{it.util}%</td>
                    <td className="px-3 py-2 font-mono">{it.speed}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() =>
                            router.push(
                              `/dashboard/chat?q=${encodeURIComponent(
                                `diagnose ${it.device_id}`
                              )}`
                            )
                          }
                          className="rounded-full border px-2.5 py-1 text-[11px] hover:bg-neutral-100"
                        >
                          Investigate
                        </button>
                        <button
                          onClick={() => {
                            if (!dev) return;
                            if (sshReg) {
                              setSshDevice(dev);
                            } else {
                              setRegisteringDevice({
                                id: dev.id,
                                name: dev.name,
                                ip: dev.ip,
                                vendor: dev.vendor,
                                ssh_host: dev.ssh_host,
                                ssh_port: dev.ssh_port,
                                ssh_user: dev.ssh_user,
                                ssh_registered: dev.ssh_registered,
                              });
                            }
                          }}
                          disabled={!dev}
                          className={`rounded-full px-2.5 py-1 text-[11px] disabled:opacity-40 ${
                            sshReg
                              ? "border border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800"
                              : "border border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                          }`}
                          title={sshReg ? "Buka terminal SSH" : "Register SSH ke device ini"}
                        >
                          <KeyRound className="mr-1 inline h-3 w-3" />
                          {sshReg ? "SSH" : "Register SSH"}
                        </button>
                        {sshReg && (
                          <button
                            onClick={() => unregisterSsh(dev!)}
                            className="rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] text-neutral-500 hover:bg-neutral-50"
                            title="Unregister SSH (hapus kredensial)"
                          >
                            Unreg
                          </button>
                        )}
                        <button
                          onClick={() => dev && deleteDevice(dev.id, dev.name)}
                          disabled={!dev || isDeleting}
                          className="rounded-full border border-rose-300 px-2.5 py-1 text-[11px] text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                          title="Hapus perangkat beserta interface & snapshot terkait"
                        >
                          {isDeleting ? "Menghapus..." : "Hapus"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <AddDeviceModal
          onClose={() => setShowAdd(false)}
          onCreated={async () => {
            setShowAdd(false);
            await load();
          }}
        />
      )}

      {registeringDevice && (
        <SshRegisterModal
          device={registeringDevice}
          onClose={() => setRegisteringDevice(null)}
          onRegistered={async () => {
            await load();
          }}
        />
      )}

      {sshDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex h-[70vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <div className="text-sm font-bold">
                  SSH Terminal — {sshDevice.name}
                </div>
                <div className="text-[11px] text-neutral-500">
                  {sshDevice.ssh_host
                    ? `SSH → ${sshDevice.ssh_user || "vornet"}@${sshDevice.ssh_host}:${sshDevice.ssh_port || 22}`
                    : "Simulated CLI (no SSH host configured)"}
                </div>
              </div>
              <button
                onClick={() => setSshDevice(null)}
                className="text-xs text-neutral-500 hover:text-black"
              >
                Close ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 bg-black">
              <Terminal deviceId={sshDevice.id} deviceName={sshDevice.name} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AddDeviceModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    ip: "",
    vendor: "mikrotik_routeros",
    site: "HQ",
    device_type: "router",
  });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Gagal tambah perangkat");
        return;
      }
      onCreated();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <h2 className="mb-3 text-base font-bold">Tambah Perangkat</h2>
        <p className="mb-3 text-[11px] text-neutral-500">
          Cukup isi metadata device. Setelah tersimpan, klik <strong>Register SSH</strong> di baris
          device untuk memverifikasi kredensial SSH.
        </p>

        <div className="mb-2">
          <label className="mb-1 block text-[11px] text-neutral-500">Name *</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="router-cabang-03"
            required
            className="w-full rounded-lg border px-3 py-1.5 text-sm"
          />
        </div>

        <div className="mb-2">
          <label className="mb-1 block text-[11px] text-neutral-500">IP *</label>
          <input
            value={form.ip}
            onChange={(e) => setForm({ ...form, ip: e.target.value })}
            placeholder="192.168.88.1"
            required
            className="w-full rounded-lg border px-3 py-1.5 text-sm"
          />
        </div>

        <div className="mb-2 grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] text-neutral-500">Vendor</label>
            <select
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              className="w-full rounded-lg border px-2 py-1.5 text-sm"
            >
              <option value="mikrotik_routeros">mikrotik_routeros</option>
              <option value="cisco_ios">cisco_ios</option>
              <option value="linux">linux</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-neutral-500">Type</label>
            <select
              value={form.device_type}
              onChange={(e) => setForm({ ...form, device_type: e.target.value })}
              className="w-full rounded-lg border px-2 py-1.5 text-sm"
            >
              <option value="router">router</option>
              <option value="switch">switch</option>
              <option value="ap">ap</option>
            </select>
          </div>
        </div>

        <div className="mb-2">
          <label className="mb-1 block text-[11px] text-neutral-500">Site</label>
          <input
            value={form.site}
            onChange={(e) => setForm({ ...form, site: e.target.value })}
            className="w-full rounded-lg border px-3 py-1.5 text-sm"
          />
        </div>

        {err && <p className="mb-2 text-xs text-rose-600">{err}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full border px-3 py-1.5 text-xs">
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
          >
            {loading ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </div>
  );
}