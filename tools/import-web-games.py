#!/usr/bin/env python3
"""Point the bundled catalog's hosted web games (engine "hms-remote") at their GitHub release zips.

Usage:
  python3 -I tools/import-web-games.py <catalog-dir> <web-games-index.json> [--add <capture-dir>]...

  <catalog-dir>           apps/desktop/resources/catalog (run after tools/import-original-catalog.py)
  <web-games-index.json>  the index.json written by tools/package-web-games.py
  --add <capture-dir>     a hosted game that is not in the original 0.3.150 catalog yet: its catalog record
                          (catalog/game.json), its commands (catalog/commands.json) and its artwork
                          (library/<gameId>/assets/{icon,banner,poster}.*) are imported like the original
                          library: artwork resized and re-encoded as WebP under art/<gameId>/, commands copied
                          byte for byte to commands/<gameId>.json.

Every game in the index gets a webGame field {url, sha256, size, version} pointing at the release
"web-games-v1"; the self-hosted app downloads it on first play, checks the sha256 and serves it from the local
server. Games with a webGame lose their selfHosted "unavailable" note. Requires Pillow (for --add).
"""

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

RELEASE_BASE = "https://github.com/hypemystream/hypemystream/releases/download/web-games-v1"
ART_LIMITS = {"icon": (256, 256), "banner": (1280, 1280), "poster": (720, 1280)}
WEBP_QUALITY = 82
ALLOWED_URL_HOSTS = {"github.com", "www.roblox.com", "localhost", "127.0.0.1"}


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def convert_art(source: Path, dest: Path, kind: str) -> None:
    from PIL import Image

    image = Image.open(source)
    image.load()
    has_alpha = image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info)
    image = image.convert("RGBA" if has_alpha else "RGB")
    image.thumbnail(ART_LIMITS[kind], Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    image.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)


def add_game(catalog: Path, games: list, capture: Path) -> str:
    record = json.loads((capture / "catalog/game.json").read_text(encoding="utf-8"))
    game_id = record["id"]
    if record.get("engine") != "hms-remote":
        raise SystemExit(f"{capture}: {game_id} is not a hosted web game")
    game = dict(record)
    art = capture / "library" / game_id / "assets"
    for kind in ("icon", "banner", "poster"):
        sources = sorted(art.glob(f"{kind}.*"))
        if sources:
            convert_art(sources[0], catalog / "art" / game_id / f"{kind}.webp", kind)
            game[f"{kind}Url"] = f"/catalog/art/{game_id}/{kind}.webp"
        else:
            game[f"{kind}Url"] = None
    game["modSha256"] = None
    game["modSize"] = None

    commands_source = capture / "catalog/commands.json"
    commands = json.loads(commands_source.read_text(encoding="utf-8"))
    if not isinstance(commands, list) or any(c.get("gameId") != game_id for c in commands):
        raise SystemExit(f"{commands_source}: expected a list of {game_id} commands")
    shutil.copyfile(commands_source, catalog / "commands" / f"{game_id}.json")

    existing = next((i for i, g in enumerate(games) if g["id"] == game_id), None)
    if existing is not None:
        games[existing] = game
    else:
        # Next to the other hosted games.
        last_remote = max((i for i, g in enumerate(games) if g["engine"] == "hms-remote"), default=len(games) - 1)
        games.insert(last_remote + 1, game)
    return game_id


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("index", type=Path)
    parser.add_argument("--add", action="append", type=Path, default=[])
    args = parser.parse_args()
    catalog = args.catalog.resolve()
    games_file = catalog / "games.json"
    document = json.loads(games_file.read_text(encoding="utf-8"))
    games = document["games"]

    for capture in args.add:
        print(f"added {add_game(catalog, games, capture.resolve())}")

    index = json.loads(args.index.read_text(encoding="utf-8"))
    by_id = {g["id"]: g for g in games}
    for game_id, entry in sorted(index.items()):
        game = by_id.get(game_id)
        if not game or game["engine"] != "hms-remote":
            raise SystemExit(f"{game_id}: not a hosted web game in {games_file}")
        if (game.get("engineConfig") or {}).get("gameKey") != entry["gameKey"]:
            raise SystemExit(f"{game_id}: gameKey {entry['gameKey']} does not match the catalog")
        game["webGame"] = {
            "url": f"{RELEASE_BASE}/{entry['file']}",
            "sha256": entry["sha256"],
            "size": entry["size"],
            "version": entry["version"],
        }
        game.pop("selfHosted", None)
        print(f"{game_id}: {game['webGame']['url']}")

    write_json(games_file, document)
    for path in catalog.rglob("*.json"):
        for host in re.findall(r"https?://([^/:\"\\\s]+)", path.read_text(encoding="utf-8")):
            if host not in ALLOWED_URL_HOSTS:
                raise SystemExit(f"{path} still points at {host}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
