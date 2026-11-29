import * as fs from "node:fs";
import { dirname, join } from "node:path";
import AdmZip from "adm-zip";
import { normalizeUnityVersion } from "../engines/unity/il2cpp-stamp";
import { readUnityPlayerVersion } from "../engines/unity/pe-file-version";
import { type ClrAssembly, type ClrType, type TypeHandle, readClrAssembly } from "./clr-metadata";

export type MissingReason = "assembly-missing" | "type-missing" | "no-such-member" | "signature-changed";

export type MissingRef = {
  reason: MissingReason;
  /** Assemblies of ours holding the reference. */
  from: string[];
  assembly: string;
  type: string;
  member?: string;
  signature?: string;
  /** Same-named members the game does define, for `signature-changed`. */
  available?: string[];
};

export type RefcheckResult = {
  subjects: string[];
  typeRefsChecked: number;
  memberRefsChecked: number;
  missing: MissingRef[];
  /** Framework/loader assemblies we could not read, so their references went unchecked. */
  unchecked: { assembly: string; refs: number }[];
};

/**
 * Assemblies the game legitimately may not carry: the base class library's facades and the mod
 * loader's own. A reference into one we can't find is unchecked, not missing. Anything else unresolved
 * is a game assembly that vanished.
 */
const NON_GAME_ASSEMBLY =
  /^(mscorlib|netstandard|system(\..+)?|microsoft\..+|windowsbase|bepinex(\..+)?|0harmony|harmonyx|monomod(\..+)?|mono\..+)$/i;

export type RefcheckInput = {
  /** Our DLLs, whose outgoing references are checked. */
  subjects: ClrAssembly[];
  /** The game's assemblies. They win over `supporting` when a name appears in both. */
  game: ClrAssembly[];
  /** Other assemblies that travel with the mod (loader, bundled libraries). */
  supporting?: ClrAssembly[];
};

type Resolved = { kind: "type"; type: ClrType; assembly: ClrAssembly } | { kind: "no-assembly" } | { kind: "no-type" };

const MAX_FORWARD_HOPS = 8;

export function runRefcheck({ subjects, game, supporting = [] }: RefcheckInput): RefcheckResult {
  const byName = new Map<string, ClrAssembly>();
  for (const assembly of [...game, ...subjects, ...supporting]) {
    const key = assembly.name.toLowerCase();
    if (!byName.has(key)) byName.set(key, assembly);
  }

  const resolve = (assemblyName: string, key: string, hops = 0): Resolved => {
    const assembly = byName.get(assemblyName.toLowerCase());
    if (!assembly) return { kind: "no-assembly" };
    const type = assembly.types.get(key);
    if (type) return { kind: "type", type, assembly };
    // A nested type travels with its outermost type, so a forward of `Outer` also moves `Outer/Inner`.
    const forwardedTo = assembly.forwards.get(key) ?? assembly.forwards.get(key.split("/")[0]);
    if (forwardedTo && hops < MAX_FORWARD_HOPS) return resolve(forwardedTo, key, hops + 1);
    return { kind: "no-type" };
  };

  const missing = new Map<string, MissingRef>();
  const unchecked = new Map<string, number>();
  const report = (entry: Omit<MissingRef, "from">, from: string) => {
    const id = [entry.reason, entry.assembly, entry.type, entry.member, entry.signature].join("|");
    const existing = missing.get(id);
    if (!existing) missing.set(id, { ...entry, from: [from] });
    else if (!existing.from.includes(from)) existing.from.push(from);
  };
  const noteUnresolvedAssembly = (assembly: string, type: string, from: string) => {
    if (NON_GAME_ASSEMBLY.test(assembly)) unchecked.set(assembly, (unchecked.get(assembly) ?? 0) + 1);
    else report({ reason: "assembly-missing", assembly, type }, from);
  };

  let typeRefsChecked = 0;
  let memberRefsChecked = 0;

  for (const subject of subjects) {
    const resolveHandle = (handle: TypeHandle, within: ClrAssembly): Resolved =>
      resolve(handle.assembly ?? within.name, handle.key);

    for (const handle of subject.typeRefs) {
      if (handle.assembly === null) continue;
      const found = resolveHandle(handle, subject);
      typeRefsChecked++;
      if (found.kind === "no-assembly") noteUnresolvedAssembly(handle.assembly, handle.key, subject.name);
      else if (found.kind === "no-type") {
        report({ reason: "type-missing", assembly: handle.assembly, type: handle.key }, subject.name);
      }
    }

    for (const ref of subject.memberRefs) {
      if (ref.parent.assembly === null) continue;
      const assembly = ref.parent.assembly;
      const parent = resolveHandle(ref.parent, subject);
      memberRefsChecked++;
      const member = { assembly, type: ref.parent.key, member: ref.name, signature: ref.signature };
      if (parent.kind === "no-assembly") {
        noteUnresolvedAssembly(assembly, ref.parent.key, subject.name);
      } else if (parent.kind === "no-type") {
        report({ reason: "type-missing", ...member }, subject.name);
      } else {
        const lookup = findMember(parent.type, parent.assembly, ref, resolveHandle);
        if (lookup.status === "incomplete") {
          unchecked.set(lookup.assembly, (unchecked.get(lookup.assembly) ?? 0) + 1);
        } else if (lookup.status === "absent") {
          const available = lookup.overloads;
          if (available.length > 0) report({ reason: "signature-changed", ...member, available }, subject.name);
          else report({ reason: "no-such-member", ...member }, subject.name);
        }
      }
    }
  }

  return {
    subjects: subjects.map((s) => s.name),
    typeRefsChecked,
    memberRefsChecked,
    missing: [...missing.values()].sort(
      (a, b) =>
        a.assembly.localeCompare(b.assembly) ||
        a.type.localeCompare(b.type) ||
        (a.member ?? "").localeCompare(b.member ?? ""),
    ),
    unchecked: [...unchecked]
      .map(([assembly, refs]) => ({ assembly, refs }))
      .sort((a, b) => a.assembly.localeCompare(b.assembly)),
  };
}

type Lookup =
  | { status: "found" }
  | { status: "absent"; overloads: string[] }
  | { status: "incomplete"; assembly: string };

/**
 * Walk the type and its ancestors, as the runtime does when binding a MemberRef, so a member moved to a
 * base class still counts. Interfaces are walked too: a reference through a derived interface names
 * the derived one.
 */
function findMember(
  start: ClrType,
  startAssembly: ClrAssembly,
  ref: { name: string; kind: "method" | "field"; signature: string },
  resolveHandle: (handle: TypeHandle, within: ClrAssembly) => Resolved,
): Lookup {
  const pending: { type: ClrType; assembly: ClrAssembly; viaInstantiation: boolean }[] = [
    { type: start, assembly: startAssembly, viaInstantiation: false },
  ];
  const seen = new Set<ClrType>();
  const overloads: string[] = [];
  let unreadAncestor: string | null = null;

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || seen.has(current.type)) continue;
    seen.add(current.type);
    const { type, assembly, viaInstantiation } = current;

    const signatures = (ref.kind === "method" ? type.methods : type.fields).get(ref.name);
    if (signatures) {
      // Below a `Base<int>` the reference's signature is substituted and the definition's is open, so
      // they can't be compared textually. The name is the strongest honest match there.
      if (viaInstantiation || signatures.includes(ref.signature)) return { status: "found" };
      overloads.push(...signatures);
    }

    const ancestors = [...(type.base ? [type.base] : []), ...type.interfaces];
    for (const ancestor of ancestors) {
      const found = resolveHandle(ancestor, assembly);
      if (found.kind === "type") {
        const instantiated = "instantiated" in ancestor && ancestor.instantiated === true;
        pending.push({
          type: found.type,
          assembly: found.assembly,
          viaInstantiation: viaInstantiation || instantiated,
        });
      } else if (ancestor.key !== "System.Object") {
        unreadAncestor ??= ancestor.assembly ?? assembly.name;
      }
    }
  }

  if (overloads.length === 0 && unreadAncestor) return { status: "incomplete", assembly: unreadAncestor };
  return { status: "absent", overloads: [...new Set(overloads)] };
}

export function formatMissingRef(ref: MissingRef): string {
  const owner = `[${ref.assembly}] ${ref.type}`;
  const head = ref.member ? `${owner}::${ref.member} ${ref.signature ?? ""}`.trimEnd() : owner;
  const note =
    ref.reason === "assembly-missing"
      ? " (assembly not found)"
      : ref.reason === "type-missing"
        ? " (type not found)"
        : ref.reason === "no-such-member"
          ? " (member not found)"
          : ` (signature changed; game has: ${ref.available?.join(" | ")})`;
  return `${head}${note}`;
}

export type UnityRuntime =
  | { kind: "mono"; root: string; managedDir: string }
  | { kind: "il2cpp"; root: string }
  | { kind: "unknown" };

function detectAt(dir: string): UnityRuntime {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return { kind: "unknown" };
  }
  if (names.includes("GameAssembly.dll")) return { kind: "il2cpp", root: dir };
  for (const name of names.filter((n) => n.endsWith("_Data"))) {
    const managedDir = join(dir, name, "Managed");
    if (fs.existsSync(join(managedDir, "Assembly-CSharp.dll"))) return { kind: "mono", root: dir, managedDir };
  }
  return { kind: "unknown" };
}

/** Classify an install on disk. Some depots wrap the game in one extra folder, so look one level down. */
export function detectUnityRuntime(installPath: string): UnityRuntime {
  const top = detectAt(installPath);
  if (top.kind !== "unknown") return top;
  let children: fs.Dirent[];
  try {
    children = fs.readdirSync(installPath, { withFileTypes: true });
  } catch {
    return top;
  }
  const found = children
    .filter((entry) => entry.isDirectory())
    .map((entry) => detectAt(join(installPath, entry.name)))
    .filter((runtime) => runtime.kind !== "unknown");
  return found.length === 1 ? found[0] : top;
}

export type SteamBuild = { buildId: string | null; lastUpdated: string | null };

/** `buildid` and `LastUpdated` (epoch seconds, returned as ISO) from an appmanifest's text. */
export function parseSteamAppManifest(text: string): SteamBuild {
  const value = (key: string) => new RegExp(`"${key}"\\s+"([^"]+)"`, "i").exec(text)?.[1] ?? null;
  const seconds = Number(value("LastUpdated"));
  return {
    buildId: value("buildid"),
    lastUpdated: seconds > 0 ? new Date(seconds * 1000).toISOString() : null,
  };
}

/** The manifest sits at `<library>/steamapps/`, two levels above `steamapps/common/<game>`. */
export function readSteamBuild(installPath: string, steamAppId: string | undefined): SteamBuild {
  if (!steamAppId) return { buildId: null, lastUpdated: null };
  try {
    return parseSteamAppManifest(
      fs.readFileSync(join(installPath, "..", "..", `appmanifest_${steamAppId}.acf`), "utf8"),
    );
  } catch {
    return { buildId: null, lastUpdated: null };
  }
}

const UNITY_VERSION = /\b\d{1,4}\.\d+\.\d+[abfpx]\d+\b/;
const SERIALIZED_HEADER_BYTES = 256;

/** A serialized Unity file carries its editor version as text near the start; its offset varies by format. */
export function parseSerializedUnityVersion(head: Buffer): string | null {
  return UNITY_VERSION.exec(head.toString("latin1"))?.[0] ?? null;
}

function readGlobalGameManagersVersion(dataDir: string): string | null {
  try {
    const fd = fs.openSync(join(dataDir, "globalgamemanagers"), "r");
    try {
      const head = Buffer.alloc(SERIALIZED_HEADER_BYTES);
      return parseSerializedUnityVersion(head.subarray(0, fs.readSync(fd, head, 0, head.length, 0)));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

/** `UnityPlayer.dll` first, as the desktop reads it; older Mono builds without one fall back to the data file. */
export async function readInstalledUnityVersion(root: string, managedDir: string): Promise<string | null> {
  const player = await readUnityPlayerVersion(root);
  return player ? normalizeUnityVersion(player) : readGlobalGameManagersVersion(dirname(managedDir));
}

export function isUnityVersion(value: string): boolean {
  return new RegExp(`^${UNITY_VERSION.source}$`).test(value);
}

export type UnityJump = {
  current: string | null;
  builtAgainst: string | null;
  /** Where `builtAgainst` came from; null when nothing recorded it. */
  builtAgainstSource: string | null;
  status: "same-major" | "major-change" | "unknown";
  warning: string | null;
};

const unityMajor = (version: string) => version.split(".")[0];

/** Unity's major is the year-style first number: 2022.3 to 6000.0 is a jump, 6000.0 to 6000.3 is not. */
export function compareUnityVersions(
  current: string | null,
  builtAgainst: string | null,
  source: string | null,
): UnityJump {
  const base = { current, builtAgainst, builtAgainstSource: builtAgainst ? source : null };
  if (!current || !builtAgainst) return { ...base, status: "unknown", warning: null };
  if (unityMajor(current) === unityMajor(builtAgainst)) return { ...base, status: "same-major", warning: null };
  return {
    ...base,
    status: "major-change",
    warning: `Unity major version changed: mod built against ${builtAgainst}, game is now ${current}. Passing references does not prove the mod works; it needs a bench run.`,
  };
}

export type ModFile = { path: string; bytes: Buffer };

function readDirectoryFiles(root: string): ModFile[] {
  const files: ModFile[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".dll")) continue;
    const full = join(entry.parentPath, entry.name);
    files.push({ path: full.slice(root.length + 1).replaceAll("\\", "/"), bytes: fs.readFileSync(full) });
  }
  return files;
}

/** The DLLs of a mod artifact: a zip, a single DLL, or an installed folder. */
export function readModFiles(artifactPath: string): ModFile[] {
  if (fs.statSync(artifactPath).isDirectory()) return readDirectoryFiles(artifactPath);
  if (artifactPath.toLowerCase().endsWith(".dll")) {
    return [
      {
        path: artifactPath.replaceAll("\\", "/").split("/").pop() ?? artifactPath,
        bytes: fs.readFileSync(artifactPath),
      },
    ];
  }
  // PowerShell 5.1's Compress-Archive writes backslash entry names, so normalise before any path matching.
  return new AdmZip(artifactPath)
    .getEntries()
    .filter((entry) => !entry.isDirectory && entry.entryName.toLowerCase().endsWith(".dll"))
    .map((entry) => ({ path: entry.entryName.replaceAll("\\", "/"), bytes: entry.getData() }));
}

/** Loader payload bundled in an artifact: useful for resolving references, but not code of ours. */
const SUPPORTING_PATH = /(^|\/)(BepInEx\/(core|patchers)|dotnet|MelonLoader|0_TFP_Harmony)\//i;

export function partitionModFiles(files: ModFile[]): { subjects: ClrAssembly[]; supporting: ClrAssembly[] } {
  const subjects: ClrAssembly[] = [];
  const supporting: ClrAssembly[] = [];
  for (const file of files) {
    const assembly = readClrAssembly(file.bytes);
    if (assembly) (SUPPORTING_PATH.test(file.path) ? supporting : subjects).push(assembly);
  }
  return { subjects, supporting };
}

/** Every managed assembly directly inside `dir`; absent or unreadable directories yield none. */
export function readAssemblyDir(dir: string): ClrAssembly[] {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const assemblies: ClrAssembly[] = [];
  for (const name of names) {
    if (!name.toLowerCase().endsWith(".dll")) continue;
    const assembly = readClrAssembly(fs.readFileSync(join(dir, name)));
    if (assembly) assemblies.push(assembly);
  }
  return assemblies;
}
