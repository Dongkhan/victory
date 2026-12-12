#!/usr/bin/env python3
"""Build the offline Battle Chess 1988 Android APK with existing SDK tools; no Gradle/downloads."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

PROJECT = Path(__file__).resolve().parent
ROOT = PROJECT.parent
SDK = Path(os.environ.get("ANDROID_HOME", str(Path.home() / "Android/Sdk")))
BT = SDK / "build-tools/35.0.1"
PLATFORM = SDK / "platforms/android-36/android.jar"
JDK = Path(os.environ.get("JAVA_HOME", str(Path.home() / "tools/jdk17")))
OUT = PROJECT / "out"
APK = OUT / "BattleChess1988-v0.3.1-debug.apk"


def run(args: list[str | Path]) -> None:
    command = [str(arg) for arg in args]
    print("+", " ".join(command), flush=True)
    subprocess.run(command, cwd=ROOT, env=ENV, check=True)


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    global ENV
    ENV = dict(os.environ)
    ENV["JAVA_HOME"] = str(JDK)
    ENV["PATH"] = str(JDK / "bin") + os.pathsep + ENV.get("PATH", "")
    for path in [JDK / "bin/javac", BT / "aapt2", BT / "zipalign", BT / "d8", BT / "apksigner", PLATFORM]:
        if not path.is_file():
            raise RuntimeError(f"Required local build tool missing: {path}")
    keystore = Path.home() / ".android/debug.keystore"
    if not keystore.is_file():
        raise RuntimeError("An existing Android debug keystore is required")
    sources = sorted((PROJECT / "src").rglob("*.java"))
    if not sources or not (PROJECT / "AndroidManifest.xml").is_file():
        raise RuntimeError("Android sources and manifest must exist")

    (PROJECT / "build").mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="work-", dir=PROJECT / "build"))
    www = work / "assets/www"
    www.mkdir(parents=True, exist_ok=True)

    for fname, src_rel in [("index.html", "dist/index.html"), ("icon.png", "icon.png")]:
        src_file = ROOT / src_rel
        if not src_file.is_file():
            raise RuntimeError(f"Missing web asset: {src_file}")
        shutil.copy2(src_file, www / fname)

    res = work / "res"
    shutil.copytree(PROJECT / "res", res)
    (res / "drawable").mkdir(exist_ok=True)
    shutil.copy2(ROOT / "icon.png", res / "drawable/app_icon.png")

    classes, dex = work / "classes", work / "dex"
    classes.mkdir()
    dex.mkdir()
    run([JDK / "bin/javac", "-encoding", "UTF-8", "--release", "8",
         "-classpath", PLATFORM, "-d", classes, *sources])
    run([BT / "d8", "--release", "--lib", PLATFORM, "--min-api", "26", "--output", dex,
         *sorted(classes.rglob("*.class"))])
    run([BT / "aapt2", "compile", "--dir", res, "-o", work / "res.zip"])

    base = work / "base.apk"
    run([BT / "aapt2", "link", "-o", base, "-I", PLATFORM,
         "--manifest", PROJECT / "AndroidManifest.xml",
         "-A", work / "assets", "--min-sdk-version", "26", "--target-sdk-version", "34",
         "--auto-add-overlay", work / "res.zip"])

    with zipfile.ZipFile(base, "a", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(dex.glob("classes*.dex")):
            archive.write(path, path.name)

    aligned = work / "aligned.apk"
    run([BT / "zipalign", "-f", "4", base, aligned])

    signed = work / "signed.apk"
    run([BT / "apksigner", "sign", "--ks", keystore,
         "--ks-pass", "pass:android", "--key-pass", "pass:android",
         "--out", signed, aligned])
    run([BT / "zipalign", "-c", "4", signed])
    run([BT / "apksigner", "verify", "--verbose", "--print-certs", signed])

    with zipfile.ZipFile(signed) as archive:
        names = set(archive.namelist())
        for expected in ["classes.dex", "assets/www/index.html", "assets/www/icon.png"]:
            if expected not in names:
                raise RuntimeError(f"Missing APK asset: {expected}")

    shutil.copy2(signed, APK)
    (OUT / (APK.name + ".sha256")).write_text(digest(APK) + "  " + APK.name + "\n", encoding="utf-8")
    print(json.dumps({
        "apk": str(APK),
        "bytes": APK.stat().st_size,
        "sha256": digest(APK),
    }, indent=2))


if __name__ == "__main__":
    main()
