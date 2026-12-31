#!/usr/bin/env python3
"""Build the single-file app (index.html) from the source files in src/.

  src/index.template.html   page markup, with %%CSS%% and %%JS%% where the styles and the app script go
  src/css/order.txt         the CSS files, in order
  src/js/order.txt          the JavaScript files, in order (they share one scope, so order matters)
  src/assets/, src/vendor/  logos and third-party libraries, inlined at %%LOGO_*%%, %%TRYSTERO%%, %%QRCODE%%

Usage:  python3 src/build.py            -> writes index.html in the repo root
        python3 src/build.py --check    -> exits 1 if index.html is out of date
"""
import os, re, sys, base64
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
def read(*p): return open(os.path.join(here, *p), encoding="utf-8").read()
def script_safe(js): return js.replace("</script", "<\\/script")
def ordered(folder):
    names = [l.strip() for l in read(folder, "order.txt").splitlines() if l.strip() and not l.startswith("#")]
    on_disk = sorted(os.path.relpath(os.path.join(d, f), os.path.join(here, folder)).replace(os.sep, "/")
                     for d, _, fs in os.walk(os.path.join(here, folder)) for f in fs if f.endswith((".js", ".css")))
    missing = sorted(set(on_disk) - set(names)); gone = sorted(set(names) - set(on_disk))
    if missing or gone: sys.exit("src/%s/order.txt is out of step: not listed %s, missing on disk %s" % (folder, missing, gone))
    return "".join(read(folder, n) for n in names)

css = ordered("css"); js = ordered("js")
html = read("index.template.html").replace("%%CSS%%", css.rstrip("\n")).replace("%%JS%%", js.rstrip("\n"))
for asset in ("day.webp","night.webp","companion.svg"):
    with open(os.path.join(here,"assets",asset),"rb") as image:
        mime = "svg+xml" if asset.endswith(".svg") else "webp"
        data = image.read()
        # Keep the published SVG payload identical on Windows and LF-only checkouts.
        if asset.endswith(".svg"):
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        html = html.replace("%%"+asset+"%%","data:image/"+mime+";base64,"+base64.b64encode(data).decode())
trystero = script_safe(read("vendor", "trystero.iife.js")).split("\n//# sourceMappingURL")[0]
html = (html.replace("%%LOGO_TM%%", "data:image/png;base64,"+base64.b64encode(open(os.path.join(root,"icon-192.png"),"rb").read()).decode())
            .replace("%%TRYSTERO%%", trystero)
            .replace("%%QRCODE%%", script_safe(read("vendor", "qrcode.min.js"))))
from html import escape
from pathlib import Path
def legal_file(name):
    return (Path(root)/name).read_text(encoding="utf-8").strip()
notices = legal_file("THIRD-PARTY-NOTICES.md")
license_text=read("vendor","jsQR-LICENSE.txt")
if license_text.strip() not in notices or notices.count("Permission is hereby granted") < 5:
    sys.exit("Missing third-party licence notices")
sections = [("Community Use Licence 1.0", "LICENSE"),
            ("Branding and artwork", "BRANDING.md"),
            ("Third-party trademarks", "TRADEMARKS.md"),
            ("Earlier MIT licence through build 63", "licences/MIT-through-build-63.txt"),
            ("Third-party software licences", "THIRD-PARTY-NOTICES.md")]
if html.count("%%LEGAL%%") != 1:
    sys.exit("Missing offline legal template")
html=html.replace("%%LEGAL%%", "".join(
    "<details><summary>"+escape(label)+"</summary><pre>"+escape(legal_file(file))+"</pre></details>"
    for label,file in sections))
html=html.replace("%%QRREADER%%",script_safe("/* jsQR 1.4.0, Apache 2.0\n"+license_text+"*/\n"+read("vendor","jsQR.js")))
for marker in ("%%QRREADER%%","%%CSS%%", "%%JS%%", "%%LOGO_TM%%", "%%LOGO_CO%%", "%%TRYSTERO%%", "%%QRCODE%%"):
    assert marker not in html, marker
# the files share one scope: two functions with the same name would silently override each other
dupes = [n for n, c in __import__("collections").Counter(re.findall(r"^\s*function\s+([A-Za-z_$][\w$]*)\s*\(", js, re.M)).items() if c > 1]
if dupes: sys.exit("duplicate function names across src/js: %s" % dupes)
out = os.path.join(root, "index.html")
# Hash published LF bytes, including on Windows checkouts.
import hashlib, json
from pathlib import Path
def sha(data): return hashlib.sha256(data).hexdigest()
files = {"index.html": sha(html.encode())}
for name in ("manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"):
    data = (Path(root)/name).read_bytes()
    files[name] = sha(data.replace(b"\r\n", b"\n") if name.endswith(".webmanifest") else data)
# Identify the loaded page independently of the marketing version.
# Hash the placeholder build, then hash the final bytes in the worker manifest.
shell_id = sha(json.dumps(files).encode())[:20]
assert html.count("%%OFFLINE_SHELL%%")==1
html = html.replace("%%OFFLINE_SHELL%%",shell_id)
files["index.html"] = sha(html.encode())
release = dict(version=re.search(r'var APP_VERSION="([^"]+)"',js)[1],revision=sha(json.dumps(files).encode())[:20],shell=shell_id,files=files)
worker = Path(root)/"sw.js"
before = worker.read_text(encoding="utf8")
header = "const RELEASE = "+json.dumps(release,ensure_ascii=False,separators=(",",":"))+";"
after = re.sub(r"^const RELEASE = .*;$",lambda _:header,before,flags=re.M)
if header not in after: sys.exit("Missing worker manifest")
if "--check" in sys.argv:
    if after != before: sys.exit("Run python src/build.py to update sw.js")
else:
    worker.write_bytes(after.encode())
if "--check" in sys.argv:
    # A Windows text-mode read can mask different bytes from the browser cache.
    manifest_path = Path(root) / "manifest.webmanifest"
    if sha(manifest_path.read_bytes()) != files["manifest.webmanifest"]:
        sys.exit("manifest.webmanifest must use LF line endings to match the offline cache. Recheck .gitattributes.")
    cur = Path(out).read_bytes() if os.path.exists(out) else b""
    if cur != html.encode("utf-8"):
        print("index.html is out of date: run  python3 src/build.py"); sys.exit(1)
    print("index.html is up to date"); sys.exit(0)
Path(out).write_bytes(html.encode())
print("built index.html (%d KB)" % (len(html.encode("utf-8")) // 1024))
