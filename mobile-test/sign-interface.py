"""Publish only the TEST web assets prepared by prepare.mjs, never native code."""
import argparse
import base64
import hashlib
import pathlib
import subprocess
import tempfile
import zipfile

root = pathlib.Path(__file__).resolve().parent
args = argparse.ArgumentParser()
args.add_argument("--apk", type=int, required=True)
args.add_argument("--minimum", type=int, required=True)
args.add_argument("--ui", type=int, required=True, help="Integer, e.g. 1701 for interface 17.01")
args.add_argument("--notes", required=True)
args.add_argument("--bundled", action="store_true", help="No separate interface download for a new binary")
args.add_argument("--output", type=pathlib.Path, default=root.parent / "public/downloads")
release = args.parse_args()
if not 17 <= release.minimum <= release.apk or not 1700 <= release.ui < 2**31:
    args.error("Invalid version")
if release.bundled and (release.minimum != release.apk or release.ui != release.apk * 100):
    args.error("Bundled releases must match their APK version")
if not release.notes.strip() or len(release.notes)>220 or len(release.notes.splitlines()) != 1:
    args.error("Use a single short line for release notes")
key = pathlib.Path.home()/".config/tmanina-android-test/interface-signing.pem"
public = root/"android/app/src/main/res/raw/interface_signer.der"
if subprocess.check_output(["openssl","pkey","-in",key,"-pubout","-outform","DER"]) != public.read_bytes():
    args.error("Unexpected signing key")
release.output.mkdir(exist_ok=True, parents=True)
with tempfile.TemporaryDirectory(dir=release.output) as tmp:
    work = pathlib.Path(tmp)
    length, digest = 0, "-"
    if not release.bundled:
        assets = root/"dist"
        if 'data-push-env="testing"' not in (assets/"index.html").read_text():
            args.error("Prepare the TEST web export first")
        archive = work/f"interface-{release.ui}.zip"
        with zipfile.ZipFile(archive,"w",zipfile.ZIP_DEFLATED) as z:
            for f in sorted(assets.rglob("*")):
                if f.is_symlink() or f.suffix.lower() in [".apk",".so",".dex",".jar",".class",".env",".pem"]:
                    args.error("Unexpected file in TEST export")
                if f.is_file():
                    z.write(f,f.relative_to(assets))
            if len(z.filelist)>3000 or sum(i.file_size for i in z.filelist)>64*1024**2:
                args.error("Too many assets")
        length = archive.stat().st_size
        if length>20*1024**2:
            args.error("Bundle exceeds download limit")
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        target = release.output/archive.name
        if target.exists() and target.read_bytes()!=archive.read_bytes():
            args.error("Use a new interface number")
        archive.replace(target)
    payload = "\n".join(map(str,["tmanina-test-v1",release.apk,release.minimum,release.ui,length,digest,release.notes.strip()])).encode()
    signature = subprocess.check_output(["openssl","dgst","-sha256","-sign",key],input=payload)
    manifest = work/"android-test.txt"
    manifest.write_bytes(base64.b64encode(signature)+b"\n"+payload)
    manifest.replace(release.output/manifest.name)
