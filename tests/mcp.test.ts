// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "bun:test";
import { join } from "node:path";

const BIN = join(import.meta.dir, "..", "bin", "pipeau.ts");

test("the MCP server stays up, lists its tools and answers a call", async () => {
  const proc = Bun.spawn([process.execPath, BIN, "mcp"], {
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
  });
  const send = (m: unknown): void => {
    proc.stdin.write(`${JSON.stringify(m)}\n`);
    proc.stdin.flush();
  };
  const lines: unknown[] = [];
  const reader = proc.stdout.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const next = async (): Promise<{
    id?: number;
    result?: Record<string, unknown>;
  }> => {
    for (;;) {
      const i = buffer.indexOf("\n");
      if (i >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 1);
        lines.push(line);
        return JSON.parse(line);
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("serveur MCP fermé");
      buffer += decoder.decode(value);
    }
  };
  try {
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    });
    expect((await next()).id).toBe(1);
    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const tools = (await next()).result?.tools as { name: string }[];
    expect(tools.map((t) => t.name)).toContain("pipeau_verify");
    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "pipeau_calc", arguments: { expression: "99/(99+999)" } },
    });
    const call = (await next()).result as {
      content: { text: string }[];
      isError: boolean;
    };
    expect(call.isError).toBe(false);
    expect(call.content[0]?.text).toContain("0.0901");
  } finally {
    proc.kill();
  }
}, 20000);
