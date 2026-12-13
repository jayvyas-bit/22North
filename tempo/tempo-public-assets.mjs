// @tempo-generated app public asset server
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
const types = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
};
export async function publicAsset(url, host) {
  let name;
  try {
    name = decodeURIComponent(new URL(url, "http://localhost").pathname)
      .replace(/^\/+/, "");
  } catch {
    return null;
  }
  if (!name || name.split(/[\\/]/).some((part) => part === "..")) return null;
  const directories = [
    path.join(host, "public"),
    path.resolve(host, "../public"),
  ];
  for (const directory of directories) {
    try {
      const root = await realpath(directory);
      const file = await realpath(path.join(root, name));
      if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile())
        continue;
      return new Response(await readFile(file), {
        headers: {
          "Content-Type": types[path.extname(file).toLowerCase()]
            || "application/octet-stream",
        },
      });
    } catch {
      // An unreadable or invalid path is a miss, so the host can handle it.
    }
  }
  return null;
}
export function publicAssets() {
  return {
    name: "tempo-app-public",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        publicAsset(req.url, server.config.root).then(async (response) => {
          if (!response) return next();
          res.writeHead(response.status, Object.fromEntries(response.headers));
          const body = req.method === "HEAD"
            ? undefined : Buffer.from(await response.arrayBuffer());
          res.end(body);
        }).catch(next);
      });
    },
  };
}
