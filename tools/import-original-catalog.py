#!/usr/bin/env python3
"""Import the original HypeMyStream 0.3.150 game library into the desktop app's bundled catalog.

Usage:
  python3 -I tools/import-original-catalog.py <original-assets-dir> <catalog-out-dir> <release-assets-dir>

  <original-assets-dir>  the original asset package (catalog/, library/, gifts/)
  <catalog-out-dir>      apps/desktop/resources/catalog (bundled with the app, committed)
  <release-assets-dir>   folder for the GitHub release "mods-v1" (mods/*.zip + mods/index.json, NOT committed)

Requires Pillow (artwork is resized and re-encoded as WebP). Reads only catalog/, library/ and gifts/.

What it does:
  - games.json: the original 112-row catalog. Ids, names, descriptions, engines and engine configs stay as they
    were. Artwork URLs become /catalog/art/<gameId>/<kind>.webp (served by the local server on 127.0.0.1).
    modFileUrl becomes the GitHub release URL <RELEASE_BASE>/<gameId>-<modVersion>.zip, with the original
    sha256 (the old storage file name) kept as modSha256 so the app verifies the download.
  - commands/<gameId>.json: copied byte for byte.
  - gifts/<platform>.json + gifts/<platform>/<image>: the original gift catalogs, icons served locally.
  - mods: every original mod.zip copied unchanged to <release-assets-dir>/mods, plus index.json.
"""

import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

RELEASE_BASE = "https://github.com/hypemystream/hypemystream/releases/download/mods-v1"
ART_LIMITS = {"icon": (256, 256), "banner": (1280, 1280), "poster": (720, 1280)}
WEBP_QUALITY = 82
GIFT_MAX_PX = 256
GIFT_TARGET_PX = 168
# Every URL left in the bundled catalog must point at one of these (old cloud storage URLs must all be rewritten).
ALLOWED_URL_HOSTS = {"github.com", "www.roblox.com", "localhost", "127.0.0.1"}

HOSTED_REASON = (
    "Hosted web game: it ran on the HypeMyStream cloud and its files were never part of the desktop app, "
    "so it is not available in the self-hosted version."
)
MISSING_MOD_REASON = "The original mod package for this game was not available, so it cannot be installed."


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def convert_art(source: Path, dest: Path, kind: str) -> None:
    image = Image.open(source)
    image.load()
    has_alpha = image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info)
    image = image.convert("RGBA" if has_alpha else "RGB")
    image.thumbnail(ART_LIMITS[kind], Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    image.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)


def copy_gift_image(source: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(source)
    if max(image.size) <= GIFT_MAX_PX:
        shutil.copyfile(source, dest)
        return
    image.load()
    image = image.convert("RGBA")
    image.thumbnail((GIFT_TARGET_PX, GIFT_TARGET_PX), Image.LANCZOS)
    if dest.suffix.lower() == ".png":
        image.save(dest, "PNG", optimize=True)
    else:
        image.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)


def main() -> int:
    if len(sys.argv) != 4:
        print(__doc__)
        return 2
    src, out, release = (Path(arg).resolve() for arg in sys.argv[1:])
    if out.exists():
        shutil.rmtree(out)
    mods_out = release / "mods"
    mods_out.mkdir(parents=True, exist_ok=True)

    catalog = json.loads((src / "catalog/games.json").read_text(encoding="utf-8"))
    capture = json.loads((src / "capture-report.json").read_text(encoding="utf-8"))
    assets_by_game = {
        report["id"]: {asset["kind"]: asset["path"] for asset in report.get("assets", [])}
        for report in capture["reports"]
    }

    games = []
    mod_index = {}
    problems = []
    for original in catalog["games"]:
        game = dict(original)
        game_id = game["id"]

        for kind in ("icon", "banner", "poster"):
            relative = assets_by_game.get(game_id, {}).get(kind)
            if relative and (src / relative).is_file():
                convert_art(src / relative, out / "art" / game_id / f"{kind}.webp", kind)
                game[f"{kind}Url"] = f"/catalog/art/{game_id}/{kind}.webp"
            else:
                game[f"{kind}Url"] = None

        game["modSha256"] = None
        game["modSize"] = None
        old_url = original.get("modFileUrl")
        zip_path = src / "library" / game_id / "mod.zip"
        if old_url and zip_path.is_file():
            actual = sha256_file(zip_path)
            name_match = re.fullmatch(r"([0-9a-f]{64})\.zip", old_url.rsplit("/", 1)[-1])
            catalog_sha = name_match.group(1) if name_match else None
            if catalog_sha and catalog_sha != actual:
                problems.append(f"{game_id}: catalog sha256 {catalog_sha} != mod.zip {actual} (catalog hash kept)")
            file_name = f"{game_id}-{game['modVersion']}.zip"
            dest = mods_out / file_name
            shutil.copyfile(zip_path, dest)
            if sha256_file(dest) != actual:
                raise SystemExit(f"copy of {zip_path} does not match the source")
            game["modFileUrl"] = f"{RELEASE_BASE}/{file_name}"
            game["modSha256"] = catalog_sha or actual
            game["modSize"] = dest.stat().st_size
            if not catalog_sha:
                # The old storage file name was not a content hash, so the catalog never carried one.
                game["modSha256Source"] = "package"
                problems.append(f"{game_id}: catalog had no sha256 (file name {old_url.rsplit('/', 1)[-1]}); "
                                f"using the package hash {actual}")
            mod_index[game_id] = {
                "file": file_name,
                "version": game["modVersion"],
                "sha256": actual,
                "size": game["modSize"],
            }
        elif old_url:
            game["modFileUrl"] = None
            game["state"] = "locked:unavailable"
            game["selfHosted"] = {"available": False, "reason": MISSING_MOD_REASON}
            problems.append(f"{game_id}: no mod package in the original assets; listed as unavailable")

        if game["engine"] == "hms-remote":
            game["selfHosted"] = {"available": False, "reason": HOSTED_REASON}
        games.append(game)

    write_json(
        out / "games.json",
        {
            "source": "HypeMyStream 0.3.150 original game catalog",
            "version": catalog["version"],
            "capturedAt": catalog["capturedAt"],
            "games": games,
        },
    )

    commands_dir = src / "catalog/commands"
    command_count = 0
    for game in games:
        source = commands_dir / f"{game['id']}.json"
        dest = out / "commands" / source.name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, dest)
        command_count += len(json.loads(source.read_text(encoding="utf-8")))

    gift_count = 0
    for platform_dir in sorted(p for p in (src / "gifts").iterdir() if p.is_dir()):
        platform = platform_dir.name
        gifts = json.loads((platform_dir / "catalog.json").read_text(encoding="utf-8"))
        images = {p.stem: p for p in (platform_dir / "images").iterdir()} if (platform_dir / "images").is_dir() else {}
        for gift in gifts:
            image = images.get(str(gift["id"]))
            if image:
                copy_gift_image(image, out / "gifts" / platform / image.name)
                gift["iconUrl"] = f"/catalog/gifts/{platform}/{image.name}"
            else:
                gift["iconUrl"] = None
                problems.append(f"gift {platform}/{gift['id']}: no image")
        gift_count += len(gifts)
        write_json(out / "gifts" / f"{platform}.json", gifts)

    write_json(mods_out / "index.json", dict(sorted(mod_index.items())))

    for path in out.rglob("*.json"):
        for host in re.findall(r"https?://([^/:\"\\\s]+)", path.read_text(encoding="utf-8")):
            if host not in ALLOWED_URL_HOSTS:
                raise SystemExit(f"{path} still points at {host}")

    art_bytes = sum(p.stat().st_size for p in (out / "art").rglob("*") if p.is_file())
    total_bytes = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print(f"games: {len(games)}  commands: {command_count}  gifts: {gift_count}  mods: {len(mod_index)}")
    print(f"art: {art_bytes / 1e6:.1f} MB  catalog total: {total_bytes / 1e6:.1f} MB")
    for problem in problems:
        print(f"note: {problem}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
