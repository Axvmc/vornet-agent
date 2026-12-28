  "use client";

  import { useEffect, useState } from "react";
  import {
    User,
    CreditCard,
    SlidersHorizontal,
    Info,
    Mail,
    Calendar,
    GraduationCap,
    ShieldCheck,
    Pencil,
    Lock,
    ChevronRight,
    Monitor,
    Sun,
    Moon,
    Globe,
    Clock,
    Bell,
    Network,
    Bot,
    RefreshCcw,
    Save,
    Maximize2,
    HelpCircle,
  } from "lucide-react";

  type Tab = "Personal" | "account" | "preferences" | "about";

  const TABS: { id: Tab; label: string }[] = [
    { id: "Personal", label: "Personal" },
    { id: "account", label: "Account" },
    { id: "preferences", label: "Preferences" },
    { id: "about", label: "About" },
  ];

  type Session = { id: string; os: string; browser: string; location: string };

  const SESSIONS: Session[] = [
    { id: "1", os: "Windows", browser: "Chrome", location: "Jakarta, Indonesia" },
    { id: "2", os: "Windows", browser: "Chrome", location: "Jakarta, Indonesia" },
    { id: "3", os: "Windows", browser: "Chrome", location: "Jakarta, Indonesia" },
  ];

  export default function SettingsPage() {
    const [tab, setTab] = useState<Tab>("Personal");
    const [saving, setSaving] = useState(false);

    // ---- Personal state ----
    const [name, setName] = useState("Mr.Cain");
    const [username, setUsername] = useState("@AdminVornet");
    const [email, setEmail] = useState("AdminVornet@gmail.com");
    const [birthday, setBirthday] = useState("September 16, 1045");
    const [avatar, setAvatar] = useState<string>("");

    // ---- Account state ----
    const [accUsername, setAccUsername] = useState("Mr.Cain");
    const [accEmail, setAccEmail] = useState("AdminVornet@gmail.com");
    const [accBirthday, setAccBirthday] = useState("16 September 1945");

  // load profil tersimpan saat mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("vornet_profile");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.name) setName(p.name);
        if (p.name) setAccUsername(p.name);
        if (p.email) setAccEmail(p.email);
        if (p.birthday) setAccBirthday(p.birthday);
        if (p.avatar) setAvatar(p.avatar);
      }
    } catch {
      // ignore
    }
  }, []);

    // ---- Preferences state ----
    const [theme, setTheme] = useState<"light" | "dark">("light");
    const [language, setLanguage] = useState("Indonesia");
    const [timezone, setTimezone] = useState("GMT +7 (Wib, Jakarta)");
    const [notif, setNotif] = useState({
      email: true,
      network: true,
      ai: true,
      system: true,
    });

  function onSave() {
    setSaving(true);
    try {
      localStorage.setItem(
        "vornet_profile",
        JSON.stringify({ name, username, email, birthday, avatar })
      );
    } catch {
      // ignore
    }
    setTimeout(() => setSaving(false), 600);
  }

function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
  const f = e.target.files?.[0];
  if (!f) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 256;
      const ratio = Math.min(max / img.width, max / img.height, 1);
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setAvatar(dataUrl);
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(f);
}

    return (
      <div className="p-6">
        <div className="mb-4">
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-neutral-500">Control your account</p>
        </div>

        {/* Tabs */}
        <div className="mb-6 inline-flex rounded-full border border-neutral-200 bg-white p-1 shadow-sm">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                tab === t.id
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ================= PERSONAL ================= */}
        {tab === "Personal" && (
          <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="h-40 w-40 overflow-hidden rounded-full border-2 border-neutral-600 bg-neutral-100">
                    {avatar ? (
                      <img src={avatar} alt="avatar" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <User className="h-16 w-16 text-neutral-400" />
                      </div>
                    )}
                  </div>
                  <label className="absolute bottom-2 right-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-white shadow hover:bg-neutral-50">
                    <Pencil className="h-4 w-4" />
                    <input type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
                  </label>
                </div>

                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-4 w-full max-w-[220px] text-center text-xl font-bold outline-none"
                />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full max-w-[220px] text-center text-sm text-neutral-500 outline-none"
                />

                <div className="mt-4 flex flex-col items-center gap-2">
                  <span className="flex items-center gap-1 rounded-full bg-blue-100 px-4 py-1 text-xs font-semibold text-blue-700">
                    <ShieldCheck className="h-3 w-3" /> Administrator
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-green-100 px-4 py-1 text-xs font-semibold text-green-700">
                    <span className="h-2 w-2 rounded-full bg-green-500" /> Active
                  </span>
                </div>
              </div>

              <div className="border-l border-neutral-200 pl-8">
                <h3 className="mb-4 text-lg font-semibold">Personal Information</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-neutral-500" />
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="flex-1 outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-neutral-500" />
                    <input
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      className="flex-1 outline-none"
                    />
                  </div>
                </div>

                <hr className="my-6 border-neutral-200" />

                <h3 className="mb-4 text-lg font-semibold">Role & Status</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm text-neutral-600">
                      <ShieldCheck className="h-4 w-4" /> Role
                    </span>
                    <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-semibold text-blue-700">
                      Administrator
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm text-neutral-600">
                      <span className="h-2 w-2 rounded-full bg-green-500" /> Status
                    </span>
                    <span className="rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-700">
                      Active
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= ACCOUNT ================= */}
        {tab === "account" && (
          <>
            <div className="mb-3 flex justify-end gap-2">
              <button className="rounded-md border border-neutral-300 bg-white px-3 py-1 text-xs hover:bg-neutral-50">
                Log in
              </button>
              <button className="rounded-md bg-violet-600 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-700">
                Sign up
              </button>
            </div>

            <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Kiri */}
                <div className="border-neutral-200 md:border-r md:pr-6">
                  <div className="mb-2 border-l-2 border-neutral-900 pl-3">
                    <h3 className="text-lg font-semibold">Account Information</h3>
                  </div>

                  <div className="space-y-4 py-3">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white">
                        <User className="h-4 w-4 text-neutral-500" />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-neutral-500">Username</label>
                        <input
                          value={accUsername}
                          onChange={(e) => setAccUsername(e.target.value)}
                          className="w-full text-sm font-medium outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white">
                        <Mail className="h-4 w-4 text-neutral-500" />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-neutral-500">Email Address</label>
                        <input
                          value={accEmail}
                          onChange={(e) => setAccEmail(e.target.value)}
                          className="w-full text-sm font-medium outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white">
                        <Calendar className="h-4 w-4 text-neutral-500" />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-neutral-500">Birthday date</label>
                        <input
                          value={accBirthday}
                          onChange={(e) => setAccBirthday(e.target.value)}
                          className="w-full text-sm font-medium outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <hr className="my-4 border-neutral-200" />

                  <div className="mb-2 border-l-2 border-neutral-900 pl-3">
                    <h3 className="text-lg font-semibold">Account Security</h3>
                  </div>

                  <div className="space-y-2 py-2">
                    <button className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-3 py-3 text-left hover:bg-neutral-50">
                      <Lock className="h-4 w-4 text-neutral-500" />
                      <span className="flex-1 text-sm">Change Password</span>
                      <ChevronRight className="h-4 w-4 text-neutral-400" />
                    </button>
                    <button className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-3 py-3 text-left hover:bg-neutral-50">
                      <Mail className="h-4 w-4 text-neutral-500" />
                      <span className="flex-1 text-sm">Change Mail</span>
                      <ChevronRight className="h-4 w-4 text-neutral-400" />
                    </button>
                  </div>
                </div>

                {/* Kanan */}
                <div>
                  <div className="mb-2 border-l-2 border-neutral-900 pl-3">
                    <h3 className="text-lg font-semibold">Account Sessions</h3>
                  </div>

                  <div className="space-y-3 py-2">
                    {SESSIONS.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center gap-3 rounded-2xl border border-neutral-200 px-4 py-3"
                      >
                        <Monitor className="h-5 w-5 text-neutral-500" />
                        <div className="flex-1 text-xs">
                          <p className="font-semibold">
                            {s.os} - {s.browser}
                          </p>
                          <p className="text-neutral-500">{s.location}</p>
                        </div>
                        <button className="rounded-full border border-neutral-300 px-3 py-1 text-[11px] hover:bg-neutral-50">
                          Log Out
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= PREFERENCES ================= */}
        {tab === "preferences" && (
          <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Kiri */}
              <div className="border-neutral-200 md:border-r md:pr-6">
                <div className="mb-4 border-l-2 border-neutral-900 pl-3">
                  <h3 className="text-lg font-semibold">Appearance</h3>
                  <p className="text-xs text-neutral-500">Choose your preferred time</p>
                </div>
                <p className="mb-2 text-sm font-medium">Theme</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTheme("light")}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${
                      theme === "light"
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <Sun className="h-4 w-4" /> Light
                  </button>
                  <button
                    onClick={() => setTheme("dark")}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${
                      theme === "dark"
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <Moon className="h-4 w-4" /> Dark
                  </button>
                </div>

                <hr className="my-5 border-neutral-200" />

                <div className="mb-4 border-l-2 border-neutral-900 pl-3">
                  <h3 className="text-lg font-semibold">Language</h3>
                </div>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full appearance-none rounded-full border border-neutral-300 bg-white py-2 pl-10 pr-8 text-sm outline-none"
                  >
                    <option>Indonesia</option>
                    <option>English</option>
                  </select>
                  <ChevronRight className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-neutral-400" />
                </div>

                <hr className="my-5 border-neutral-200" />

                <div className="mb-2 border-l-2 border-neutral-900 pl-3">
                  <h3 className="text-lg font-semibold">Timezone</h3>
                  <p className="text-xs text-neutral-500">
                    Set your time zone and Regional format.
                  </p>
                </div>
                <div className="relative mt-2">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full appearance-none rounded-full border border-neutral-300 bg-white py-2 pl-10 pr-8 text-sm outline-none"
                  >
                    <option>GMT +7 (Wib, Jakarta)</option>
                    <option>GMT +8 (Wita, Makassar)</option>
                    <option>GMT +9 (Wit, Jayapura)</option>
                  </select>
                  <ChevronRight className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-neutral-400" />
                </div>
              </div>

              {/* Kanan */}
              <div>
                <div className="mb-4 border-l-2 border-neutral-900 pl-3">
                  <h3 className="text-lg font-semibold">Notifications</h3>
                  <p className="text-xs text-neutral-500">
                    Choose what notifications you want to receive
                  </p>
                </div>

                <div className="space-y-4">
                  <NotifRow
                    icon={<Bell className="h-4 w-4 text-neutral-500" />}
                    title="Email Notifications"
                    desc="Receive important updates via email"
                    checked={notif.email}
                    onChange={(v) => setNotif((n) => ({ ...n, email: v }))}
                  />
                  <NotifRow
                    icon={<Network className="h-4 w-4 text-neutral-500" />}
                    title="Network Alerts"
                    desc="Get notified about network icon"
                    checked={notif.network}
                    onChange={(v) => setNotif((n) => ({ ...n, network: v }))}
                  />
                  <NotifRow
                    icon={<Bot className="h-4 w-4 text-neutral-500" />}
                    title="AI Agent Updates"
                    desc="Stay informed About AI Agent actity"
                    checked={notif.ai}
                    onChange={(v) => setNotif((n) => ({ ...n, ai: v }))}
                  />
                  <NotifRow
                    icon={<RefreshCcw className="h-4 w-4 text-neutral-500" />}
                    title="System Update"
                    desc="Get notified about new feature and updates"
                    checked={notif.system}
                    onChange={(v) => setNotif((n) => ({ ...n, system: v }))}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= ABOUT ================= */}
  {tab === "about" && (
    <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {/* KIRI */}
        <div>
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-neutral-100">
              <img
                src="/vornet-logo.webp"
                alt="Vornet"
                className="h-16 w-auto object-contain"
              />
            </div>
            <div>
              <h3 className="text-xl font-bold">Vornet Agent</h3>
              <p className="text-xs text-neutral-500">
                Smart Network, Smarter Control.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4 text-sm">
            <div>
              <p className="font-semibold">AI Version</p>
              <p className="text-neutral-500">V4.0.0</p>
            </div>
            <div>
              <p className="font-semibold">Developed By</p>
              <p className="text-neutral-500">Vornet Team</p>
            </div>
            <p className="text-xs text-neutral-500">
              Vornet Agent is a modern network monitoring and management solution
              for a more connected future
            </p>
          </div>
        </div>

        {/* KANAN */}
        <div className="border-neutral-200 md:border-l md:pl-8">
          <div className="mb-4 border-l-2 border-neutral-900 pl-3">
            <h3 className="text-lg font-semibold">System Information</h3>
          </div>

          <div className="space-y-4">
            <InfoRow
              icon={<Monitor className="h-4 w-4 text-neutral-500" />}
              label="OS"
              value="Windows 11"
            />
            <InfoRow
              icon={<Globe className="h-4 w-4 text-neutral-500" />}
              label="Browser"
              value="Google Chrome 141.0.0"
            />
            <InfoRow
              icon={<Maximize2 className="h-4 w-4 text-neutral-500" />}
              label="Resolution"
              value="1818 x 1024"
            />
          </div>

          <button className="mt-6 flex w-full items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-left hover:bg-neutral-200">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-200">
              <HelpCircle className="h-4 w-4 text-neutral-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Need Help?</p>
              <p className="text-xs text-neutral-500">
                Visit our document or contact support
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-neutral-400" />
          </button>
        </div>
      </div>
    </div>
  )}

        {/* Save */}
        <div className="mt-4 flex justify-end">
          <button
            onClick={onSave}
            disabled={saving}
            className="flex items-center gap-2 rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Save Change"}
          </button>
        </div>
      </div>
    );
  }

  function NotifRow({
    icon,
    title,
    desc,
    checked,
    onChange,
  }: {
    icon: React.ReactNode;
    title: string;
    desc: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white">
          {icon}
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-neutral-500">{desc}</p>
        </div>
        <button
          onClick={() => onChange(!checked)}
          className={`relative h-6 w-11 rounded-full transition ${
            checked ? "bg-violet-500" : "bg-neutral-300"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
              checked ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>
    );
  }

  function InfoRow({
    icon,
    label,
    value,
  }: {
    icon: React.ReactNode;
    label: string;
    value: string;
  }) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white">
          {icon}
        </div>
        <span className="w-24 text-sm font-medium">{label}</span>
        <span className="flex-1 text-right text-sm text-neutral-600">{value}</span>
      </div>
    );
  }