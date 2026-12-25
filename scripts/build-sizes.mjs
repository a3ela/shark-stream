import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Report uncompressed files referenced by the prerendered HTML.
for (const route of ["about", "contact", "signin"]) {
  const html = readFileSync(join(".next", "server", "app", route + ".html"), "utf8");
  const scripts = [...new Set(
    [...html.matchAll(/<script[^>]+src="([^"]+\.js(?:\?[^"]*)?)"/g)].map((match) => match[1]),
  )];
  const javascriptBytes = scripts.reduce((total, url) => {
    const file = join(".next", url.split("?")[0].replace(/^\/_next\//, ""));
    return total + statSync(file).size;
  }, 0);
  console.log(JSON.stringify({
    route: "/" + route,
    htmlBytes: Buffer.byteLength(html),
    initialScripts: scripts.length,
    javascriptBytes,
  }));
}
