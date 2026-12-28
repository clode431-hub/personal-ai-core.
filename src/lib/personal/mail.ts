import net from "node:net";
import tls from "node:tls";
import { env } from "../env.server.ts";

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
};

export function readSmtp(source: (key: string) => string | undefined = env): SmtpConfig | null {
  const host = source("SMTP_HOST");
  const user = source("SMTP_USER");
  const pass = source("SMTP_PASS");
  const from = source("SMTP_FROM") ?? user;
  if (!host || !user || !pass || !from) return null;
  const port = Number(source("SMTP_PORT") ?? "587");
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port, user, pass, from, secure: port === 465 || source("SMTP_SECURE") === "true" };
}

function readLine(socket: net.Socket): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    const onData = (chunk: Buffer) => {
      data += chunk.toString("utf8");
      if (data.includes("\n")) {
        cleanup();
        resolve(data);
      }
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onError);
    };
    socket.on("data", onData);
    socket.on("error", onError);
  });
}

function expect(reply: string, codes: string[]) {
  const code = reply.slice(0, 3);
  if (!codes.includes(code)) throw new Error(`SMTP ответил ${reply.trim()}`);
}

async function command(socket: net.Socket, line: string, ok: string[]) {
  socket.write(line + "\r\n");
  const reply = await readLine(socket);
  expect(reply, ok);
  return reply;
}

export async function sendMail(config: SmtpConfig, to: string, subject: string, text: string): Promise<void> {
  const socket: net.Socket = config.secure
    ? tls.connect({ host: config.host, port: config.port, servername: config.host })
    : net.connect({ host: config.host, port: config.port });
  socket.setTimeout(20_000);
  await new Promise<void>((resolve, reject) => {
    socket.once("secureConnect", () => resolve());
    socket.once("connect", () => {
      if (!config.secure) resolve();
    });
    socket.once("error", reject);
  });
  try {
    expect(await readLine(socket), ["220"]);
    await command(socket, "EHLO personal-ai.local", ["250"]);
    if (!config.secure) {
      await command(socket, "STARTTLS", ["220"]);
      const secure = tls.connect({ socket, servername: config.host });
      await new Promise<void>((resolve, reject) => {
        secure.once("secureConnect", () => resolve());
        secure.once("error", reject);
      });
      return sendOn(secure, config, to, subject, text);
    }
    await sendOn(socket, config, to, subject, text);
  } finally {
    socket.end();
  }
}

async function sendOn(socket: net.Socket, config: SmtpConfig, to: string, subject: string, text: string) {
  await command(socket, "EHLO personal-ai.local", ["250"]);
  await command(socket, "AUTH LOGIN", ["334"]);
  await command(socket, Buffer.from(config.user).toString("base64"), ["334"]);
  await command(socket, Buffer.from(config.pass).toString("base64"), ["235"]);
  await command(socket, `MAIL FROM:<${config.from}>`, ["250"]);
  await command(socket, `RCPT TO:<${to}>`, ["250", "251"]);
  await command(socket, "DATA", ["354"]);
  const body = [
    `From: PERSONAL AI <${config.from}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    text,
    ".",
  ].join("\r\n");
  await command(socket, body, ["250"]);
  await command(socket, "QUIT", ["221"]);
}
