# Makes release/Fisherman.zip: only what the program needs to run, plus the licences. Run app\build.cmd first.
import hashlib, os, zipfile

here = os.path.dirname(os.path.abspath(__file__))
app = os.path.join(here, "app")
out = os.path.join(here, "release")
os.makedirs(out, exist_ok=True)
zip_path = os.path.join(out, "Fisherman.zip")

files = ["Fisherman.exe", "Microsoft.Web.WebView2.Core.dll", "WebView2Loader.dll"]
for folder in ("web", "adobe", "licenses"):
    for root, _, names in os.walk(os.path.join(app, folder)):
        files += [os.path.relpath(os.path.join(root, n), app) for n in names]

with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in sorted(files):
        z.write(os.path.join(app, f), os.path.join("Fisherman", f))
    for f in ("LICENSE", "README.md", "README.ar.md"):
        z.write(os.path.join(here, f), os.path.join("Fisherman", f))

digest = hashlib.sha256(open(zip_path, "rb").read()).hexdigest()
with open(zip_path + ".sha256", "w") as t:
    t.write(digest + "  Fisherman.zip\n")
print(len(files) + 3, "files,", os.path.getsize(zip_path) // 1024, "KB,", digest)
