// Turns the full email from Gmail's "Show original" into text we can scan.
// The original is huge and often encoded (base64 / quoted-printable), so we keep the
// headers we need, decode the message, list its links and drop images and attachments.
// This runs in the browser, so the rest of the original never leaves the user's device.

const KEEP_HEADERS = [
  "from", "reply-to", "return-path", "subject", "date", "message-id",
  "authentication-results", "received-spf",
];
// At least one of these must be there, otherwise it is just normal text with a ":" in it
const EMAIL_HEADER = /^(?:from|subject|received|return-path|delivered-to|message-id|mime-version):/im;
const MAX_HEADER = 1000;
const MAX_DEPTH = 10;

type Header = { name: string; value: string };

// Splits "headers, blank line, body". Returns null if the text does not start with headers.
function splitHeaders(text: string): { headers: Header[]; body: string } | null {
  const end = text.indexOf("\n\n");
  const block = end === -1 ? text : text.slice(0, end);
  const headers: Header[] = [];
  for (const line of block.split("\n")) {
    const m = line.match(/^([\w-]+):(.*)$/);
    if (m) headers.push({ name: m[1], value: m[2].trim() });
    else if (/^[ \t]/.test(line) && headers.length) headers[headers.length - 1].value += " " + line.trim();
    else return null;
  }
  return { headers, body: end === -1 ? "" : text.slice(end + 2) };
}

const getHeader = (headers: Header[], name: string) =>
  headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";

function bytesToText(binary: string, charset: string): string {
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  try {
    return new TextDecoder(charset || "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes); // unknown charset name
  }
}

function decodeBase64(s: string, charset: string): string {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, "");
  // A half-copied email can end in the middle of a group of 4
  return bytesToText(atob(clean.slice(0, clean.length - (clean.length % 4 === 1 ? 1 : 0))), charset);
}

function decodeQuotedPrintable(s: string, charset: string): string {
  // Turn normal characters into bytes first, so pasted "é" or "₹" survives
  const binary = Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join("");
  return bytesToText(
    binary
      .replace(/=[ \t]*\n/g, "")
      .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))),
    charset
  );
}

// "=?UTF-8?B?SGVsbG8=?=" → "Hello"
const decodeHeader = (value: string) =>
  value
    .replace(/\?=\s+=\?/g, "?==?")
    .replace(/=\?([^?\s]+)\?([BQ])\?([^?]*)\?=/gi, (_, charset, kind, data) =>
      kind.toUpperCase() === "B"
        ? decodeBase64(data, charset)
        : decodeQuotedPrintable(data.replace(/_/g, " "), charset)
    )
    .replace(/\s+/g, " ");

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", zwnj: "", zwj: "", shy: "",
};

const decodeEntities = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = parseInt(hex ?? dec, hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

function htmlToText(html: string): string {
  const visible = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(style|script|title)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, "");

  // Only places a person can be sent to. Image addresses are not links.
  const links = new Set<string>();
  for (const [tag] of visible.matchAll(/<(?:a|area|form)\b[^<>]*>/gi)) {
    const m = tag.match(/\s(?:href|action)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const url = decodeEntities(m?.[1] ?? m?.[2] ?? m?.[3] ?? "").replace(/\s/g, "");
    if (/^https?:\/\//i.test(url)) links.add(url);
  }

  const text = decodeEntities(
    visible
      .replace(/\s+/g, " ")
      .replace(/<(?:br|\/?(?:p|div|tr|table|li|ul|ol|h[1-6]))\b[^<>]*>/gi, "\n")
      .replace(/<\/?t[dh]\b[^<>]*>/gi, " ")
      .replace(/<[^<>]*>/g, "")
  );
  return links.size ? `${text}\n\nLinks in this email:\n${[...links].join("\n")}` : text;
}

const tidy = (s: string) =>
  s
    .replace(/[\u00ad\u034f\u200b-\u200f\u2060\ufeff]/g, "") // invisible filler characters
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

type Part = { html: boolean; text: string };

function readPart(headers: Header[], body: string, depth: number): Part[] {
  const type = getHeader(headers, "content-type");
  const kind = type.split(";")[0].trim().toLowerCase() || "text/plain";

  const boundary = type.match(/boundary\s*=\s*(?:"([^"]+)"|([^\s;]+))/i);
  if (kind.startsWith("multipart/") && boundary && depth < MAX_DEPTH) {
    const marker = "--" + (boundary[1] ?? boundary[2]);
    const parts = ("\n" + body)
      .split("\n" + marker)
      .slice(1)
      .filter((p) => !p.startsWith("--"))
      .flatMap((p) => {
        const content = p.slice(p.indexOf("\n") + 1);
        // A part may have no headers at all: then it starts with the blank line
        const split = content.startsWith("\n") ? { headers: [], body: content.slice(1) } : splitHeaders(content);
        return split ? readPart(split.headers, split.body, depth + 1) : [{ html: false, text: content }];
      });
    // "alternative" = the same message twice. Keep the HTML one, that's what people see.
    const htmlParts = parts.filter((p) => p.html);
    return kind === "multipart/alternative" && htmlParts.length ? htmlParts : parts;
  }

  if (!kind.startsWith("text/") || /^attachment/i.test(getHeader(headers, "content-disposition"))) return [];

  const charset = type.match(/charset\s*=\s*"?([^\s;"]+)/i)?.[1] ?? "utf-8";
  const encoding = getHeader(headers, "content-transfer-encoding").toLowerCase();
  const decoded =
    encoding === "base64" ? decodeBase64(body, charset)
    : encoding === "quoted-printable" ? decodeQuotedPrintable(body, charset)
    : body;
  const html = kind === "text/html";
  return [{ html, text: html ? htmlToText(decoded) : decoded }];
}

export function readableEmail(raw: string): string {
  const text = raw.replace(/\r\n?/g, "\n").trimStart();
  const email = splitHeaders(text);
  // Copied from the normal Gmail page, not from "Show original": scan it as it is
  if (!email || !email.body || !email.headers.some((h) => EMAIL_HEADER.test(h.name + ":"))) return raw;

  const headers = email.headers
    .filter((h) => KEEP_HEADERS.includes(h.name.toLowerCase()))
    .map((h) => `${h.name}: ${decodeHeader(h.value).slice(0, MAX_HEADER)}`);
  const body = readPart(email.headers, email.body, 0).map((p) => tidy(p.text)).join("\n\n");
  return `${headers.join("\n")}\n\n${body}`;
}
