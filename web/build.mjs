// Builds the phone version into dist/web from the same files as the extension. Run: node web/build.mjs
import { createHash } from "node:crypto"
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const out = join(root, "dist", "web")
const read = (f) => readFileSync(join(root, f), "utf8").replace(/\r\n/g, "\n")
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const write = (f, s) => writeFileSync(join(out, f), s)
const shim = read("web/shim.js")
const { version } = JSON.parse(read("extension/manifest.json"))
const wrap = (chrome, ...parts) => `// TTD Fast-Paste ${version}, built from github.com/Sandy-vibecoder/ttd-fast-paste\n(() => {\n${shim}\nconst chrome = ${chrome};\n${parts.join("\n")}\n})();\n`

const helper = wrap("onTTD(new URL('./', document.currentScript.src).href)", read("extension/content.js"))
const digest = createHash("sha384").update(helper).digest()
const file = `helper-${digest.toString("hex").slice(0, 10)}.js`
write(file, helper)
write("app-bundle.js", wrap("ownPage(false)", `const HELPER = ${JSON.stringify({ file, integrity: "sha384-" + digest.toString("base64") })};`, read("extension/rules.js"), read("extension/xlsx.js"), read("extension/setup.js"), read("web/app.js")))
write("practice-bundle.js", wrap("ownPage(true)", read("extension/practice.js"), read("extension/content.js")))
write("index.html", read("web/index.html"))
write("practice.html", read("extension/practice.html")
  .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">')
  .replace("</style>", "@media(max-width:700px){.row{grid-template-columns:1fr;padding-bottom:16px;border-bottom:1px solid #ddd}main{padding:0 12px;margin-bottom:340px}#pop>div{width:92vw;box-sizing:border-box;margin-bottom:auto;margin-top:8px}li{padding:12px 14px}}</style>")
  .replace(/<script[\s\S]*<\/script>/, '<script src="practice-bundle.js"></script>'))
for (const f of ["template.xlsx", "icon48.png", "icon128.png"]) copyFileSync(join(root, "extension", f), join(out, f))
write("manifest.webmanifest", JSON.stringify({ name: "TTD Fast-Paste", short_name: "TTD Paste", start_url: "./", display: "browser", background_color: "#faf8fc", theme_color: "#663399", icons: [48, 128].map((n) => ({ src: `icon${n}.png`, sizes: `${n}x${n}`, type: "image/png" })) }))
const files = ["./", "practice.html", "app-bundle.js", "practice-bundle.js", "template.xlsx", "icon48.png", "icon128.png", "manifest.webmanifest"]
write("sw.js", `const V = "ttd-${digest.toString("hex").slice(0, 10)}-${createHash("sha256").update(read("web/index.html") + read("web/app.js") + read("extension/setup.js") + read("extension/practice.js")).digest("hex").slice(0, 8)}"
addEventListener("install", (e) => { skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(${JSON.stringify(files)}))) })
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("ttd-") && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())))
// Newest version when online, saved copy when not
addEventListener("fetch", (e) => { if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))) })
`)
console.log("built", file, helper.length)
