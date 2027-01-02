"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  User, Mail, Calendar, Shield, Activity, Lock, Bell, Globe,
  Clock, Monitor, Smartphone, Sun, Moon, Save, Loader2, CheckCircle2,
  AlertTriangle, ExternalLink, KeyRound
} from "lucide-react";

type Tab = "personal" | "account" | "preferences" | "about";

type Profile = {
  full_name: string;
  username: string;
  email: string;
  birthday: string;
  role: string;
  status: string;
  avatar_url: string;
};

type Preferences = {
  theme: "light" | "dark";
  language: "id" | "en";
  timezone: string;
  notifications: {
    email: boolean;
    network_alerts: boolean;
    ai_updates: boolean;
    system_updates: boolean;
  };
};

type Session = {
  device: string;
  browser: string;
  os: string;
  timezone: string;
  resolution: string;
  current: boolean;
  language: string;
  platform: string;
  deviceId: string;
  ip: string;
  location: string;
};

function detectSession(): Session {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  let browser = "Unknown Browser";
  let browserVersion = "";
  if (/Edg\/([\d.]+)/.test(ua)) {
    browser = "Microsoft Edge";
    browserVersion = ua.match(/Edg\/([\d.]+)/)?.[1]?.split(".")[0] || "";
  } else if (/Chrome\/([\d.]+)/.test(ua) && !/Edg\//.test(ua)) {
    browser = "Google Chrome";
    browserVersion = ua.match(/Chrome\/([\d.]+)/)?.[1]?.split(".")[0] || "";
  } else if (/Firefox\/([\d.]+)/.test(ua)) {
    browser = "Mozilla Firefox";
    browserVersion = ua.match(/Firefox\/([\d.]+)/)?.[1]?.split(".")[0] || "";
  } else if (/Safari\/([\d.]+)/.test(ua) && !/Chrome/.test(ua)) {
    browser = "Safari";
  }

  let os = "Unknown OS";
  if (/Windows NT 10\.0/.test(ua)) os = "Windows 10/11";
  else if (/Windows NT 6\.3/.test(ua)) os = "Windows 8.1";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Android ([\d.]+)/.test(ua)) {
    os = `Android ${ua.match(/Android ([\d.]+)/)?.[1]?.split(".")[0]}`;
  } else if (/iPhone|iPad|iPod/.test(ua)) {
    const ver = ua.match(/OS ([\d_]+)/)?.[1]?.replace(/_/g, ".");
    os = `iOS ${ver?.split(".")[0] || ""}`.trim();
  } else if (/Linux/.test(ua)) os = "Linux";

  let device = "Desktop";
  if (/Mobile|Android|iPhone|iPod/.test(ua)) device = "Mobile";
  else if (/iPad|Tablet/.test(ua)) device = "Tablet";

  const tz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta"
      : "Asia/Jakarta";

  const resolution =
    typeof window !== "undefined"
      ? `${window.screen.width} \u00D7 ${window.screen.height}`
      : "-";

  const language =
    typeof navigator !== "undefined" ? navigator.language : "id-ID";

  const platform =
    typeof navigator !== "undefined" ? navigator.platform || "-" : "-";

  const fingerprintRaw = `${browser}|${os}|${resolution}|${tz}|${language}`;
  let hash = 0;
  for (let i = 0; i < fingerprintRaw.length; i++) {
    hash = (hash << 5) - hash + fingerprintRaw.charCodeAt(i);
    hash |= 0;
  }
  const deviceId = `dev-${Math.abs(hash).toString(36).slice(0, 8)}`;

  return {
    device,
    browser: browserVersion ? `${browser} ${browserVersion}` : browser,
    os,
    timezone: tz,
    resolution,
    current: true,
    language,
    platform,
    deviceId,
    ip: "",
    location: "",
  };
}

const TABS: { key: Tab; label: string }[] = [
  { key: "personal", label: "Personal" },
  { key: "account", label: "Account" },
  { key: "preferences", label: "Preferences" },
  { key: "about", label: "About" },
];

export function SettingsClient() {
  const [tab, setTab] = useState<Tab>("personal");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [originalProfile, setOriginalProfile] = useState<Profile | null>(null);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [originalPreferences, setOriginalPreferences] = useState<Preferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const applyTheme = useCallback((theme: "light" | "dark") => {
    if (typeof document === "undefined") return;
    if (theme === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem("vornet_theme", theme);
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setProfile(json.profile);
      setOriginalProfile(json.profile);

      const normalizedPrefs = {
        ...json.preferences,
        language: json.preferences?.language === "id" ? "en" : (json.preferences?.language ?? "en"),
        timezone: json.preferences?.timezone === "Asia/Jakarta" ? "Asia/Jakarta" : "Asia/Jakarta",
      };

      setPreferences(normalizedPrefs);
      setOriginalPreferences(normalizedPrefs);

      if (normalizedPrefs?.theme) {
        applyTheme(normalizedPrefs.theme);
      }
      if (normalizedPrefs?.timezone) {
        try {
          localStorage.setItem("vornet_timezone", normalizedPrefs.timezone);
        } catch {}
      }
    } catch (e) {
      setToast({ type: "err", msg: e instanceof Error ? e.message : "Load gagal" });
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setSession(detectSession());

    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  ip: data.ip || "",
                  location: [data.city, data.region, data.country_name]
                    .filter(Boolean)
                    .join(", "),
                }
              : prev
          );
        }
      })
      .catch(() => {});
  }, []);

  const dirty = useMemo(() => {
    if (!profile || !originalProfile || !preferences || !originalPreferences) return false;
    return (
      JSON.stringify(profile) !== JSON.stringify(originalProfile) ||
      JSON.stringify(preferences) !== JSON.stringify(originalPreferences)
    );
  }, [profile, originalProfile, preferences, originalPreferences]);

  async function save() {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, preferences }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
      setOriginalProfile(profile);
      setOriginalPreferences(preferences);

      if (preferences) {
        applyTheme(preferences.theme);
        try {
          localStorage.setItem("vornet_timezone", preferences.timezone);
          localStorage.setItem("vornet_language", preferences.language);
        } catch {}
        window.dispatchEvent(new Event("vornet-prefs-changed"));
      }

      setToast({ type: "ok", msg: "Perubahan disimpan" });
      setTimeout(() => setToast(null), 2000);
    } catch (e) {
      setToast({ type: "err", msg: e instanceof Error ? e.message : "Save gagal" });
    } finally {
      setSaving(false);
    }
  }

  function toggleNotif(key: keyof Preferences["notifications"]) {
    if (!preferences) return;
    setPreferences({
      ...preferences,
      notifications: {
        ...preferences.notifications,
        [key]: !preferences.notifications[key],
      },
    });
  }

  if (loading && !profile) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!profile || !preferences) return null;

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="mt-0.5 text-sm text-slate-500">Control your account</p>
        </div>

        <div className="mb-5 inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {tab === "personal" && (
            <PersonalTab
              profile={profile}
              onChange={(patch) => setProfile({ ...profile, ...patch })}
            />
          )}
          {tab === "account" && (
            <AccountTab profile={profile} session={session} />
          )}
          {tab === "preferences" && (
            <PreferencesTab
              preferences={preferences}
              onChange={setPreferences}
              onToggleNotif={toggleNotif}
              onLiveTheme={applyTheme}
            />
          )}
          {tab === "about" && <AboutTab session={session} />}
        </div>

        {tab !== "about" && (
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => {
                setProfile(originalProfile);
                setPreferences(originalPreferences);
              }}
              disabled={!dirty || saving}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Reset
            </button>
            <button
              onClick={save}
              disabled={!dirty || saving}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? "Menyimpan..." : "Save Change"}
            </button>
          </div>
        )}

        {toast && (
          <div
            className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold shadow-lg ${
              toast.type === "ok"
                ? "bg-emerald-600 text-white"
                : "bg-rose-600 text-white"
            }`}
          >
            {toast.type === "ok" ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {toast.msg}
          </div>
        )}
      </div>
    </div>
  );
}

function PersonalTab({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  function handleAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize ke max 256x256 biar base64 nggak kegedean
        const max = 256;
        let { width, height } = img;
        if (width > max || height > max) {
          const scale = Math.min(max / width, max / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        onChange({ avatar_url: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white transition hover:border-red-300"
            title="Ganti foto profil"
          >
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="avatar" className="h-full w-full object-cover" />
            ) : (
              <img
                src="/vornet-logo.webp"
                alt="Vornet"
                className="h-16 w-auto object-contain"
              />
            )}
            <span className="absolute inset-0 hidden items-center justify-center rounded-full bg-black/40 text-[11px] font-semibold text-white group-hover:flex">
              Ganti Foto
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarPick}
          />
          {profile.avatar_url && (
            <button
              type="button"
              onClick={() => onChange({ avatar_url: "" })}
              className="mt-2 text-[10px] font-semibold text-rose-600 hover:underline"
            >
              Hapus foto
            </button>
          )}
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">
          {profile.full_name || "-"}
        </h2>
        <p className="text-xs text-slate-500">@{profile.username || "-"}</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">
          <Shield className="h-3 w-3" />
          {profile.role}
        </span>
        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {profile.status}
        </span>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Personal Information</h3>

        <Field
          icon={User}
          label="Full Name"
          value={profile.full_name}
          onChange={(v) => onChange({ full_name: v })}
        />
        <Field
          icon={User}
          label="Username"
          value={profile.username}
          onChange={(v) => onChange({ username: v })}
        />
        <Field
          icon={Mail}
          label="Email"
          value={profile.email}
          onChange={(v) => onChange({ email: v })}
          type="email"
        />
        <Field
          icon={Calendar}
          label="Birthday"
          value={profile.birthday}
          onChange={(v) => onChange({ birthday: v })}
          type="date"
        />
      </div>
    </div>
  );
}

function Field({
  icon: Icon,
  label,
  value,
  onChange,
  type = "text",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </label>
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 focus-within:border-blue-400">
        <Icon className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-sm text-slate-800 outline-none"
        />
      </div>
    </div>
  );
}

function AccountTab({
  profile,
  session,
}: {
  profile: Profile;
  session: Session | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className="block h-4 w-0.5 bg-slate-900" />
          Account Information
        </h3>

        <InfoRow icon={User} label="Username" value={profile.username} />
        <InfoRow icon={Mail} label="Email" value={profile.email} />
        <InfoRow icon={Calendar} label="Birthday" value={profile.birthday || "-"} />

        <div className="border-t border-slate-100 pt-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="block h-4 w-0.5 bg-slate-900" />
            Account Security
          </h3>
          <div className="space-y-2">
            <button
              disabled
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs text-slate-400"
              title="Belum tersedia ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â butuh setup auth backend"
            >
              <span className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5" />
                Change Password
              </span>
              <span className="text-[10px] uppercase">Coming soon</span>
            </button>
            <button
              disabled
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs text-slate-400"
              title="Belum tersedia ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â butuh setup auth backend"
            >
              <span className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5" />
                Change Email
              </span>
              <span className="text-[10px] uppercase">Coming soon</span>
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className="block h-4 w-0.5 bg-slate-900" />
          Account Sessions
        </h3>

        {session ? (
          <SessionRow session={session} />
        ) : (
          <p className="text-xs text-slate-400">Memuat informasi sesi...</p>
        )}
      </div>
    </div>
  );
}

function SessionRow({ session }: { session: Session }) {
  const tzShort = session.timezone.split("/").pop()?.replace("_", " ") ?? "";
  const resClean = session.resolution
    ? session.resolution
        .replace(/[^\d]+/g, " ")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .join(" \u00D7 ")
    : "-";

  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
      {session.device === "Mobile" ? (
        <Smartphone className="mt-1 h-4 w-4 shrink-0 text-slate-500" />
      ) : (
        <Monitor className="mt-1 h-4 w-4 shrink-0 text-slate-500" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-slate-900">
            {session.device} {"\u00B7"} {session.browser}
          </p>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            Current
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-600">
          {session.os} {"\u00B7"} {session.location || tzShort} {"\u00B7"} {session.timezone}
        </p>

        <p className="mt-0.5 text-[11px] text-slate-500">
          {resClean} {"\u00B7"} {session.language} {"\u00B7"} {session.platform}
        </p>

        {session.ip && (
          <p className="mt-0.5 font-mono text-[10px] text-slate-400">
            IP: {session.ip} {"\u00B7"} Device: {session.deviceId}
          </p>
        )}
      </div>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
        <Icon className="h-3.5 w-3.5 text-slate-500" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <p className="truncate text-sm text-slate-800">{value || "-"}</p>
      </div>
    </div>
  );
}

function PreferencesTab({
  preferences,
  onChange,
  onToggleNotif,
  onLiveTheme,
}: {
  preferences: Preferences;
  onChange: (prefs: Preferences) => void;
  onToggleNotif: (key: keyof Preferences["notifications"]) => void;
  onLiveTheme: (theme: "light" | "dark") => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div className="space-y-5">
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="block h-4 w-0.5 bg-slate-900" />
            Appearance
          </h3>
          <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Theme
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => {
                onChange({ ...preferences, theme: "light" });
                onLiveTheme("light");
              }}
              className={`flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                preferences.theme === "light"
                  ? "border-slate-300 bg-slate-100 text-slate-900"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Light
            </button>
            <button
              onClick={() => {
                onChange({ ...preferences, theme: "dark" });
                onLiveTheme("dark");
              }}
              className={`flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                preferences.theme === "dark"
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Dark
            </button>
          </div>
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="block h-4 w-0.5 bg-slate-900" />
            Language
          </h3>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <Globe className="h-4 w-4 text-slate-400" />
            <select
              value={preferences.language}
              onChange={(e) =>
                onChange({ ...preferences, language: e.target.value as "id" | "en" })
              }
              className="w-full bg-transparent text-sm text-slate-800 outline-none"
            >
              <option value="en">English</option>
              <option value="id" disabled>
                Indonesia (Coming Soon)
              </option>
            </select>
          </div>
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="block h-4 w-0.5 bg-slate-900" />
            Timezone
          </h3>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <select
              value={preferences.timezone}
              onChange={(e) =>
                onChange({ ...preferences, timezone: e.target.value })
              }
              className="w-full bg-transparent text-sm text-slate-800 outline-none"
            >
              <option value="Asia/Jakarta">GMT +7 (WIB, Jakarta)</option>
              <option value="Asia/Makassar" disabled>
                GMT +8 (WITA, Makassar) (Coming Soon)
              </option>
              <option value="Asia/Jayapura" disabled>
                GMT +9 (WIT, Jayapura) (Coming Soon)
              </option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className="block h-4 w-0.5 bg-slate-900" />
          Notifications
        </h3>

        <NotifRow
          icon={Bell}
          title="Email Notifications"
          subtitle="Receive important updates via email"
          active={preferences.notifications.email}
          onClick={() => onToggleNotif("email")}
        />
        <NotifRow
          icon={Activity}
          title="Network Alerts"
          subtitle="Get notified about network issues"
          active={preferences.notifications.network_alerts}
          onClick={() => onToggleNotif("network_alerts")}
        />
        <NotifRow
          icon={Shield}
          title="AI Agent Updates"
          subtitle="Stay informed about AI Agent activity"
          active={preferences.notifications.ai_updates}
          onClick={() => onToggleNotif("ai_updates")}
        />
        <NotifRow
          icon={Globe}
          title="System Update"
          subtitle="Get notified about new features and updates"
          active={preferences.notifications.system_updates}
          onClick={() => onToggleNotif("system_updates")}
        />
      </div>
    </div>
  );
}

function NotifRow({
  icon: Icon,
  title,
  subtitle,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
        <Icon className="h-3.5 w-3.5 text-slate-500" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <button
        onClick={onClick}
        className={`relative h-5 w-9 shrink-0 rounded-full transition ${
          active ? "bg-violet-600" : "bg-slate-200"
        }`}
        aria-pressed={active}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            active ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function AboutTab({ session }: { session: Session | null }) {
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img
              src="/vornet-ai-avatar.webp"
              alt="Vornet AI"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Vornet Agent</h2>
            <p className="text-xs text-slate-500">Smart Network, Smarter Control.</p>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            AI Version
          </p>
          <p className="text-sm text-slate-700">V4.0.0</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Developed By
          </p>
          <p className="text-sm text-slate-700">{"Vornet Team \u2014 Sukses Terus"}</p>
        </div>
        <p className="text-xs text-slate-500">
          Vornet Agent is a modern network monitoring and management solution
          for a more connected future.
        </p>
      </div>

      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className="block h-4 w-0.5 bg-slate-900" />
          System Information
        </h3>

        <InfoRow icon={Monitor} label="OS" value={session?.os ?? "-"} />
        <InfoRow icon={Globe} label="Browser" value={session?.browser ?? "-"} />
        <InfoRow
          icon={ExternalLink}
          label="Resolution"
          value={
            session?.resolution
              ? session.resolution
                  .replace(/[^\d]+/g, " ")
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .join(" \u00D7 ")
              : "-"
          }
        />

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 opacity-90">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <KeyRound className="h-3.5 w-3.5" />
              Need Help?
            </p>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600">
              Coming Soon
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Documentation and support center will be available soon.
          </p>
        </div>
      </div>
    </div>
  );
}