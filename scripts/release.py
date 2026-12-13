"""Pack a Linux x64 release from an already built workspace. No AWS access."""
import argparse
import posixpath
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
from tempfile import TemporaryDirectory
import urllib.request

root = Path(__file__).resolve().parents[1]
dest = root / "dist"
dest.mkdir(exist_ok=True)
artifact = dest / "evently.tar.gz"
node = "node-v24.21.0-linux-x64"
checksum = "fd8e59d5a511510f6a298afb548f18c7d2b1be404d8b4a27d94fbe49f56cb2d6"


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


# Convert Windows pnpm junctions to relative Linux links inside the release.
def pack(tar, base, path):
    name = path.relative_to(base).as_posix()
    if path.is_symlink() or path.is_junction():
        target = path.resolve(strict=True)
        if not target.is_relative_to(base):
            raise ValueError(f"Unexpected external link in {name}")
        info = tarfile.TarInfo(name)
        info.type = tarfile.SYMTYPE
        info.linkname = Path(os.path.relpath(target, path.parent)).as_posix()
        info.mode = 0o777
        tar.addfile(info)
    elif path.is_dir():
        for child in sorted(path.iterdir()):
            if child.name not in (".bin", ".pnpm-workspace-state-v1.json", ".modules.yaml"):
                pack(tar, base, child)
    else:
        tar.add(path, arcname=name, recursive=False)


def verify(path):
    with tarfile.open(path) as archive:
        files = set()
        links = []
        dirs = set()
        for member in archive:
            name = member.name
            if name in files or name.startswith("/") or ".." in name.split("/") or Path(name).name.startswith(".env") or "\\" in name:
                raise ValueError("Duplicate or unsafe path in release")
            if not (member.isfile() or member.issym() or member.islnk() or member.isdir()):
                raise ValueError("Unsafe path or environment file in release")
            files.add(name)
            folder = posixpath.dirname(name)
            while folder and folder not in dirs:
                dirs.add(folder)
                folder = posixpath.dirname(folder)
            if member.islnk():
                links.append(member.linkname)
            if member.issym():
                links.append(posixpath.normpath(posixpath.join(posixpath.dirname(name), member.linkname)))
        if not archive.getmember("bin/node").mode & 0o111:
            raise ValueError("Node is not executable")
        required = {"apps/api/dist/index.js", "apps/web/server.mjs", "apps/web/dist/server/server.js",
                    "packages/shared/dist/index.js", "bin/node", "apps/api/node_modules/@evently/shared"}
        if not required.issubset(files) or not set(links).issubset(files | dirs):
            raise ValueError("Release lacks runtime files or contains broken links")
        if not any("/@img/sharp-libvips-linux-x64/lib/libvips" in name for name in files):
            raise ValueError("Missing Linux libvips")
        if not any("/@img/sharp-linux-x64/lib/" in name and name.endswith(".node") for name in files):
            raise ValueError("Missing Linux image decoder")
        print(f"Verified {len(files)} entries and {len(links)} relative links")
        print(artifact, digest(path))


parser = argparse.ArgumentParser()
parser.add_argument("--verify-only", action="store_true")
if parser.parse_args().verify_only:
    verify(artifact)
    raise SystemExit()

with TemporaryDirectory(prefix="evently-") as tmp:
    base = Path(tmp).resolve()
    for name in ["", "apps/api", "apps/web", "packages/shared", "packages/ui"]:
        (base / name).mkdir(parents=True, exist_ok=True)
        shutil.copy(root / name / "package.json", base / name)
    shutil.copy(root / "pnpm-lock.yaml", base)
    (base / "pnpm-workspace.yaml").write_text(
        (root / "pnpm-workspace.yaml").read_text() +
        "\nsupportedArchitectures:\n  os: [linux]\n  cpu: [x64]\n  libc: [glibc]\n")
    subprocess.run([shutil.which("pnpm"), "install", "--prod", "--frozen-lockfile",
                    "--ignore-scripts"], cwd=base, check=True)
    for name in ["apps/api/dist", "apps/web/dist", "packages/shared/dist"]:
        shutil.copytree(root / name, base / name)
    shutil.copy(root / "apps/web/server.mjs", base / "apps/web")
    binary = dest / (node + ".tar.xz")
    if not binary.exists() or digest(binary) != checksum:
        urllib.request.urlretrieve(f"https://nodejs.org/dist/v24.21.0/{binary.name}", binary)
    if digest(binary) != checksum:
        raise ValueError("Node distribution checksum mismatch")
    candidate = artifact.with_suffix(".partial")
    with tarfile.open(binary) as source, tarfile.open(candidate, "w:gz", compresslevel=3) as out:
        member = source.getmember(node + "/bin/node")
        data = source.extractfile(member)
        member.name = "bin/node"
        member.mode = 0o755
        out.addfile(member, data)
        for name in ["apps", "packages", "node_modules"]:
            pack(out, base, base / name)
    verify(candidate)
    candidate.replace(artifact)
