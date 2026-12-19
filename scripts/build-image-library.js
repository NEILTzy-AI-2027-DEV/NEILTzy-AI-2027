import { readdir, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("public/images");
const output = path.join(root, "library.json");
const extensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"]);

async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "library.json") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (extensions.has(path.extname(entry.name).toLowerCase())) {
      const relative = path.relative(path.resolve("public"), full).split(path.sep).join("/");
      files.push({
        name: entry.name,
        url: "/" + relative,
        category: path.relative(root, path.dirname(full)).split(path.sep).join("/") || "Utama",
        type: path.extname(entry.name).slice(1).toUpperCase()
      });
    }
  }
  return files;
}

await mkdir(root, { recursive: true });
const images = (await walk(root)).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
await writeFile(output, JSON.stringify({ generatedAt: new Date().toISOString(), count: images.length, images }, null, 2) + "\n");
console.log(`Indeks selesai: ${images.length} gambar -> public/images/library.json`);
