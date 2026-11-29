#!/usr/bin/env python3
"""Package the original hosted web games (engine "hms-remote") for the GitHub release "web-games-v1".

Usage:
  python3 -I tools/package-web-games.py --out <release-assets-dir>/web-games [--version 1.0] <capture-dir>...

  <capture-dir>  one captured game: capture-report.json plus site/<host>/play/<gameKey>/ (the files the game
                 window loads). The report lists every file with its sha256; every file is checked against it
                 and the run fails on a missing, extra or changed file (.DS_Store files are skipped).

Writes <out>/<gameKey>-<version>.zip for each game and <out>/index.json ({gameId: {gameId, gameKey, version,
file, sha256, size, files}}). The zips are deterministic: sorted entries, fixed timestamps and permissions, and
the files sit at the zip root (the zip root is the game's folder, index.html at the top). Nothing here is
committed; the catalog (apps/desktop/resources/catalog/games.json) carries each zip's URL, sha256 and size.
"""

import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

SKIPPED_NAMES = {".DS_Store"}
SAFE_KEY = re.compile(r"^[a-z0-9][a-z0-9-]*$")
SAFE_VERSION = re.compile(r"^[0-9A-Za-z][0-9A-Za-z.\-]*$")
ZIP_DATE = (1980, 1, 1, 0, 0, 0)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def game_folder(capture: Path, game_key: str) -> Path:
    matches = sorted(p for p in (capture / "site").glob(f"*/play/{game_key}") if p.is_dir())
    if len(matches) != 1:
        raise SystemExit(f"{capture}: expected one site/<host>/play/{game_key} folder, found {len(matches)}")
    return matches[0]


def report_files(report: dict, capture: Path, folder: Path) -> dict:
    """Map folder-relative path -> expected sha256, from the report's file list."""
    expected = {}
    for item in report["files"]:
        raw = Path(item["path"])
        absolute = raw if raw.is_absolute() else capture / raw
        try:
            relative = absolute.resolve().relative_to(folder.resolve()).as_posix()
        except ValueError as error:
            raise SystemExit(f"{capture}: report file {item['path']} is outside {folder}") from error
        expected[relative] = item["sha256"].lower()
    return expected


def package(capture: Path, out: Path, version: str) -> dict:
    report = json.loads((capture / "capture-report.json").read_text(encoding="utf-8"))
    game_id = report.get("gameId") or report.get("id")
    game_key = report["gameKey"]
    if not game_id or not SAFE_KEY.match(game_key):
        raise SystemExit(f"{capture}: bad game id/key {game_id!r}/{game_key!r}")
    folder = game_folder(capture, game_key)
    expected = report_files(report, capture, folder)

    on_disk = {
        p.relative_to(folder).as_posix(): p
        for p in folder.rglob("*")
        if p.is_file() and p.name not in SKIPPED_NAMES
    }
    missing = sorted(set(expected) - set(on_disk))
    extra = sorted(set(on_disk) - set(expected))
    if missing or extra:
        raise SystemExit(f"{game_key}: files differ from capture-report.json (missing {missing}, extra {extra})")
    for relative, path in on_disk.items():
        actual = sha256_file(path)
        if actual != expected[relative]:
            raise SystemExit(f"{game_key}: {relative} sha256 {actual} != capture-report {expected[relative]}")
    if "index.html" not in on_disk:
        raise SystemExit(f"{game_key}: no index.html at the folder root")

    file_name = f"{game_key}-{version}.zip"
    dest = out / file_name
    tmp = dest.with_suffix(".zip.part")
    with zipfile.ZipFile(tmp, "w") as archive:
        for relative in sorted(on_disk):
            info = zipfile.ZipInfo(relative, date_time=ZIP_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3  # unix
            info.external_attr = (0o100644 & 0xFFFF) << 16
            archive.writestr(info, on_disk[relative].read_bytes(), compresslevel=9)
    tmp.replace(dest)

    # Re-read the zip and check every entry against the report once more.
    with zipfile.ZipFile(dest) as archive:
        names = sorted(archive.namelist())
        if names != sorted(on_disk):
            raise SystemExit(f"{file_name}: entries do not match the folder")
        for name in names:
            if hashlib.sha256(archive.read(name)).hexdigest() != expected[name]:
                raise SystemExit(f"{file_name}: {name} changed while zipping")

    return {
        "gameId": game_id,
        "gameKey": game_key,
        "version": version,
        "file": file_name,
        "sha256": sha256_file(dest),
        "size": dest.stat().st_size,
        "files": len(on_disk),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--version", default="1.0")
    parser.add_argument("captures", nargs="+", type=Path)
    args = parser.parse_args()
    if not SAFE_VERSION.match(args.version):
        raise SystemExit(f"bad version {args.version!r}")
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)

    index_path = out / "index.json"
    index = json.loads(index_path.read_text(encoding="utf-8")) if index_path.is_file() else {}
    for capture in args.captures:
        entry = package(capture.resolve(), out, args.version)
        index[entry["gameId"]] = entry
        print(f"{entry['file']}  {entry['size']} bytes  sha256 {entry['sha256']}  ({entry['files']} files)")
    index_path.write_text(json.dumps(dict(sorted(index.items())), indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
