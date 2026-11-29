#!/usr/bin/env python3
"""Independent check of an (ad-hoc) embedded code signature, since `rcodesign verify`
mis-handles the empty CMS blob of ad-hoc signatures.

usage: verify-adhoc.py <Mach-O> [<bundle dir: X.app or X.framework/Versions/A>]
Checks every code-page hash in the CodeDirectory against the file bytes, and (if the
bundle dir is given) the Info.plist (slot 1) and CodeResources (slot 3) special slots.
Thin Mach-O only (that is what electron-builder emits per arch)."""
import hashlib, os, struct, subprocess, sys

RCODESIGN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bin", "rcodesign")
HASHES = {1: hashlib.sha1, 2: hashlib.sha256}

def main():
    binary = sys.argv[1]
    contents = sys.argv[2] if len(sys.argv) > 2 else None
    cd = subprocess.run([RCODESIGN, "extract", "code-directory-raw", binary],
                        check=True, capture_output=True).stdout
    (magic, length, version, flags, hash_off, ident_off, n_special, n_code,
     code_limit, hash_size, hash_type, _platform, page_log2) = struct.unpack(">IIIIIIIIIBBBB", cd[:40])
    assert magic == 0xFADE0C02, hex(magic)
    ident = cd[ident_off:cd.index(b"\0", ident_off)].decode()
    h = HASHES[hash_type]
    page = 1 << page_log2
    data = open(binary, "rb").read()
    bad = 0
    for i in range(n_code):
        want = cd[hash_off + i * hash_size: hash_off + (i + 1) * hash_size]
        got = h(data[i * page: min((i + 1) * page, code_limit)]).digest()[:hash_size]
        bad += want != got
    print(f"{binary}\n  identifier={ident} flags=0x{flags:x}{' (ADHOC)' if flags & 2 else ''} "
          f"hash={h().name} pages={n_code} codeLimit={code_limit} page-hash mismatches={bad}")
    ok = bad == 0
    if contents:
        if os.path.isdir(os.path.join(contents, "Contents")):   # .app bundle
            contents = os.path.join(contents, "Contents")
            files = ((1, "Info.plist"), (3, "_CodeSignature/CodeResources"))
        else:                                                   # framework version dir
            files = ((1, "Resources/Info.plist"), (3, "_CodeSignature/CodeResources"))
        for slot, rel in files:
            if slot > n_special:
                continue
            want = cd[hash_off - slot * hash_size: hash_off - (slot - 1) * hash_size]
            p = os.path.join(contents, rel)
            got = h(open(p, "rb").read()).digest()[:hash_size] if os.path.exists(p) else b"\0" * hash_size
            match = want == got
            ok &= match
            print(f"  special slot {slot} ({rel}): {'OK' if match else 'MISMATCH'}")
    print("  RESULT:", "VALID" if ok else "INVALID")
    sys.exit(0 if ok else 1)

main()
