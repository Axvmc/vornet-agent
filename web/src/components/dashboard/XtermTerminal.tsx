"use client";
import React, { useEffect, useRef } from "react";
import "@xterm/xterm/css/xterm.css";

export default function XtermTerminal({ deviceId, deviceName }: { deviceId: string; deviceName: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let term: any; let fit: any; let disposed = false; let buffer = "";
    async function init() {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");
      if (disposed || !containerRef.current) return;
      term = new Terminal({
        cursorBlink: true, fontSize: 13,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        theme: { background: "#0b0f17", foreground: "#e5e7eb", cursor: "#ef4444" },
      });
      fit = new FitAddon(); term.loadAddon(fit); term.open(containerRef.current); fit.fit();
      const prompt = () => term.write(`\r\n[${deviceName}] > `);
      term.writeln(`Connected to ${deviceName}\r\nType 'help' for available commands.`);
      prompt();
      term.onData(async (data: string) => {
        if (data === "\r") {
          term.write("\r\n");
          const cmd = buffer.trim(); buffer = "";
          if (!cmd) return prompt();
          if (cmd === "clear") { term.clear(); return prompt(); }
          try {
            const res = await fetch(`/api/devices/${deviceId}/ssh`, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ command: cmd }),
            });
            const json = await res.json();
            if (json.output) term.write(json.output.replace(/\n/g, "\r\n"));
            else if (json.error) term.write(`% ${json.error}\r\n`);
          } catch (e: any) { term.write(`% Network error: ${e.message}\r\n`); }
          prompt();
        } else if (data === "\u007F") {
          if (buffer.length > 0) { buffer = buffer.slice(0, -1); term.write("\b \b"); }
        } else if (data >= " ") {
          buffer += data; term.write(data);
        }
      });
      const ro = new ResizeObserver(() => fit.fit());
      ro.observe(containerRef.current);
    }
    init();
    return () => { disposed = true; if (term) term.dispose(); };
  }, [deviceId, deviceName]);

  return <div ref={containerRef} className="h-full w-full p-2" />;
}