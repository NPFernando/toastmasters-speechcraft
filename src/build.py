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
for asset in ("day.webp","night.webp","family.svg","moon.svg"):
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
license_text=read("vendor","jsQR-LICENSE.txt")
html=html.replace("%%QRREADER%%",script_safe("/* jsQR 1.4.0, Apache 2.0\n"+license_text+"*/\n"+read("vendor","jsQR.js")))
for marker in ("%%QRREADER%%","%%CSS%%", "%%JS%%", "%%LOGO_TM%%", "%%LOGO_CO%%", "%%TRYSTERO%%", "%%QRCODE%%"):
    assert marker not in html, marker
# the files share one scope: two functions with the same name would silently override each other
dupes = [n for n, c in __import__("collections").Counter(re.findall(r"^\s*function\s+([A-Za-z_$][\w$]*)\s*\(", js, re.M)).items() if c > 1]
if dupes: sys.exit("duplicate function names across src/js: %s" % dupes)
out = os.path.join(root, "index.html")
if "--check" in sys.argv:
    cur = open(out, encoding="utf-8").read() if os.path.exists(out) else ""
    if cur != html:
        print("index.html is out of date: run  python3 src/build.py"); sys.exit(1)
    print("index.html is up to date"); sys.exit(0)
open(out, "w", encoding="utf-8").write(html)
print("built index.html (%d KB)" % (len(html.encode("utf-8")) // 1024))
