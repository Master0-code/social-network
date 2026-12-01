
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createReadStream, stat } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const mediaRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), "../media");
const mediaTypes = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".m4v": "video/x-m4v",
  ".png": "image/png",
  ".webm": "video/webm",
  ".webp": "image/webp",
};

function orbitMedia() {
  return {
    name: "orbit-local-media",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/media/")) return next();
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.statusCode = 405;
          return res.end();
        }

        let relativePath;
        try {
          relativePath = decodeURIComponent(new URL(req.url, "http://localhost").pathname.slice("/media/".length));
        } catch {
          res.statusCode = 400;
          return res.end("Invalid media path");
        }

        const filePath = resolve(mediaRoot, relativePath);
        if (!filePath.startsWith(mediaRoot + sep)) {
          res.statusCode = 403;
          return res.end("Forbidden");
        }

        stat(filePath, (error, file) => {
          if (error || !file.isFile()) {
            res.statusCode = 404;
            return res.end("Media file not found");
          }

          const contentType = mediaTypes[extname(filePath).toLowerCase()] || "application/octet-stream";
          const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
          res.setHeader("Accept-Ranges", "bytes");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("Content-Type", contentType);

          if (range) {
            const start = range[1] ? Number(range[1]) : 0;
            const end = range[2] ? Math.min(Number(range[2]), file.size - 1) : file.size - 1;
            if (start > end || start >= file.size) {
              res.statusCode = 416;
              res.setHeader("Content-Range", `bytes */${file.size}`);
              return res.end();
            }
            res.statusCode = 206;
            res.setHeader("Content-Range", `bytes ${start}-${end}/${file.size}`);
            res.setHeader("Content-Length", end - start + 1);
            if (req.method === "HEAD") return res.end();
            return createReadStream(filePath, { start, end }).pipe(res);
          }

          res.setHeader("Content-Length", file.size);
          if (req.method === "HEAD") return res.end();
          createReadStream(filePath).pipe(res);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), orbitMedia()],
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
