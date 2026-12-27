import { Client } from "ssh2";

export type SshTestInput = {
  host: string;
  port: number;
  user: string;
  password: string;
  command: string;
  timeoutMs?: number;
};

export type SshTestResult = {
  ok: boolean;
  output: string;
  error: string;
  durationMs: number;
};

export function testCommandForVendor(vendor: string): string {
  const v = (vendor || "").toLowerCase();
  if (v.includes("mikrotik")) return "/system identity print";
  if (v.includes("cisco")) return "show version";
  return "echo ok";
}

export function sshTest(config: SshTestInput): Promise<SshTestResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const conn = new Client();
    let resolved = false;

    const finish = (r: { ok: boolean; output: string; error: string }) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      try { conn.end(); } catch {}
      resolve({ ...r, durationMs: Date.now() - start });
    };

    const timer = setTimeout(() => {
      finish({ ok: false, output: "", error: "Connection timeout (10s)" });
    }, config.timeoutMs ?? 10000);

    conn.on("ready", () => {
      conn.exec(config.command, (err, stream) => {
        if (err) {
          finish({ ok: false, output: "", error: `exec error: ${err.message}` });
          return;
        }
        let output = "";
        let stderr = "";
        stream.on("data", (d: Buffer) => { output += d.toString(); });
        stream.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });
        stream.on("close", () => {
          const trimmedErr = stderr.trim();
          finish({
            ok: !trimmedErr && output.trim().length > 0,
            output: output.trim(),
            error: trimmedErr,
          });
        });
      });
    });

    conn.on("error", (err: Error) => {
      finish({ ok: false, output: "", error: err.message || String(err) });
    });

    conn.connect({
      host: config.host,
      port: config.port,
      username: config.user,
      password: config.password,
      readyTimeout: 8000,
      // Demo lab: skip host key verification. Untuk produksi, ganti jadi known_hosts.
      hostVerifier: () => true,
      algorithms: {
        cipher: [
          "aes128-gcm@openssh.com", "aes256-gcm@openssh.com",
          "aes128-ctr", "aes192-ctr", "aes256-ctr",
          "aes128-cbc", "aes192-cbc", "aes256-cbc",
        ],
        serverHostKey: [
          "ssh-ed25519", "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384",
          "rsa-sha2-512", "rsa-sha2-256", "ssh-rsa",
        ],
      },
    });
  });
}