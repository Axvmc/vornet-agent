"use client";

import { useEffect, useRef, useState } from "react";
import { X, Terminal, KeyRound, CheckCircle2, XCircle, Loader2, ShieldCheck, AlertTriangle } from "lucide-react";

export type RegisterableDevice = {
  id: string;
  name: string;
  ip: string;
  vendor: string;
  ssh_host?: string | null;
  ssh_port?: number | null;
  ssh_user?: string | null;
  ssh_registered?: boolean | null;
};

type Props = {
  device: RegisterableDevice;
  onClose: () => void;
  onRegistered: () => void;
};

type LogLine = { text: string; kind?: "prompt" | "info" | "ok" | "error" | "muted" };

export function SshRegisterModal({ device, onClose, onRegistered }: Props) {
  const [host, setHost] = useState(device.ssh_host || device.ip || "");
  const [port, setPort] = useState(String(device.ssh_port ?? 22));
  const [user, setUser] = useState(device.ssh_user || "admin");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [lines, setLines] = useState<LogLine[]>([
    { text: `root@vornet:~# _`, kind: "prompt" },
  ]);
  const [testing, setTesting] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [testOk, setTestOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  const pushLine = (line: LogLine) => setLines((prev) => [...prev, line]);

  async function handleTest() {
    setError(null);
    setTestOk(false);
    setTesting(true);

    // Reset terminal dengan prompt baru
    setLines([
      { text: `root@vornet:~# ssh ${user || "user"}@${host || "host"} -p ${port || "22"}`, kind: "prompt" },
    ]);
    pushLine({ text: `[..] Membuka koneksi ke ${host}:${port} ...`, kind: "muted" });

    try {
      const res = await fetch(`/api/devices/${device.id}/ssh/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ssh_host: host,
          ssh_port: Number(port),
          ssh_user: user,
          ssh_password: password,
        }),
      });
      const json = await res.json();

      if (json.ok) {
        pushLine({ text: `[OK] Handshake & auth berhasil (${json.durationMs ?? 0}ms)`, kind: "ok" });
        pushLine({ text: `[OK] Menjalankan test command: ${json.command ?? ""}`, kind: "info" });
        if (json.output) {
          for (const line of String(json.output).split(/\r?\n/)) {
            if (line.trim()) pushLine({ text: line, kind: "info" });
          }
        }
        pushLine({ text: `[SUCCESS] SSH verified. Device siap di-register.`, kind: "ok" });
        pushLine({ text: `root@vornet:~# _`, kind: "prompt" });
        setTestOk(true);
      } else {
        pushLine({ text: `[ERROR] ${json.error || "Test SSH gagal"}`, kind: "error" });
        pushLine({ text: `root@vornet:~# _`, kind: "prompt" });
        setError(json.error || "Test SSH gagal");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      pushLine({ text: `[ERROR] ${msg}`, kind: "error" });
      pushLine({ text: `root@vornet:~# _`, kind: "prompt" });
      setError(msg);
    } finally {
      setTesting(false);
    }
  }

  async function handleRegister() {
    if (!testOk) return;
    setError(null);
    setRegistering(true);

    pushLine({ text: `root@vornet:~# vornet register-ssh ${device.name}`, kind: "prompt" });
    pushLine({ text: `[..] Menyimpan kredensial SSH ke database ...`, kind: "muted" });

    try {
      const res = await fetch(`/api/devices/${device.id}/ssh/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ssh_host: host,
          ssh_port: Number(port),
          ssh_user: user,
          ssh_password: password,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        pushLine({ text: `[ERROR] ${json.error || "Register gagal"}`, kind: "error" });
        pushLine({ text: `root@vornet:~# _`, kind: "prompt" });
        setError(json.error || "Register gagal");
        return;
      }
      pushLine({ text: `[OK] Kredensial tersimpan, device ditandai ssh_registered=true`, kind: "ok" });
      pushLine({ text: `[SUCCESS] ${device.name} siap diakses AI Agent via SSH.`, kind: "ok" });

      setTimeout(() => {
        onRegistered();
        onClose();
      }, 900);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      pushLine({ text: `[ERROR] ${msg}`, kind: "error" });
      setError(msg);
    } finally {
      setRegistering(false);
    }
  }

  const lineColor = (kind?: LogLine["kind"]) => {
    switch (kind) {
      case "prompt": return "text-emerald-400 font-semibold";
      case "ok": return "text-emerald-400";
      case "error": return "text-red-400";
      case "muted": return "text-slate-500";
      case "info": return "text-slate-200";
      default: return "text-slate-300";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Register SSH Access</h2>
              <p className="text-xs text-slate-500">
                {device.name} · {device.ip} · {device.vendor}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            disabled={testing || registering}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {/* Form */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">SSH Host</label>
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="192.168.88.1"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                disabled={testing || registering}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SSH Port</label>
              <input
                value={port}
                onChange={(e) => setPort(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="22"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                disabled={testing || registering}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SSH User</label>
              <input
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder="admin"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                disabled={testing || registering}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">SSH Password</label>
              <div className="flex gap-2">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="password MikroTik / device"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400"
                  disabled={testing || registering}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
            </div>
          </div>

          {/* Terminal */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Terminal className="h-3.5 w-3.5" />
              Terminal
            </div>
            <div
              ref={scrollRef}
              className="h-56 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[12px] leading-relaxed"
            >
              {lines.map((l, i) => (
                <div key={i} className={lineColor(l.kind)}>
                  {l.text}
                </div>
              ))}
              {testing && (
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>testing...</span>
                </div>
              )}
            </div>
          </div>

          {/* Status / Error */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {testOk && !error && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Koneksi SSH terverifikasi. Klik <strong>Register SSH</strong> untuk menyimpan & mengaktifkan device.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            {testOk ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                <span>SSH verified</span>
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5 text-slate-400" />
                <span>Belum terverifikasi</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              disabled={testing || registering}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleTest}
              disabled={testing || registering || !host || !user}
              className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Terminal className="h-3.5 w-3.5" />}
              Test Connection
            </button>
            <button
              onClick={handleRegister}
              disabled={!testOk || testing || registering}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {registering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Register SSH
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}