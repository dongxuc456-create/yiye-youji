#!/usr/bin/env python3
"""Build self-contained offline HTML from checked-in plain-text sources."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
src = root / "src"
html = (src / "index.template.html").read_text(encoding="utf-8")
for marker, fname in (("%%STYLE%%","styles.css"),("%%CORE%%","core.js"),("%%ENCRYPTED%%","encrypted-backup.js"),("%%APP%%","app.js")):
    assert html.count(marker)==1, f"missing or repeated placeholder: {marker}"
    value = (src / fname).read_text(encoding="utf-8")
    if fname.endswith(".js") and "</script" in value.lower():
        raise ValueError(f"Unsafe inline script closing tag in {fname}")
    if fname.endswith(".css") and "</style" in value.lower():
        raise ValueError(f"Unsafe inline style closing tag in {fname}")
    html = html.replace(marker, value)
out = root / "index.html"
if "--check" in sys.argv:
    if not out.exists() or out.read_bytes() != html.encode("utf-8"):
        raise SystemExit("index.html is stale; run python scripts/build.py")
    print("index.html is reproducible")
else:
    out.write_bytes(html.encode("utf-8"))
    print(f"wrote index.html ({out.stat().st_size} bytes)")
