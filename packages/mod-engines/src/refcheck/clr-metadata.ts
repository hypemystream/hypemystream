/**
 * Dependency-free reader for the ECMA-335 metadata in a managed PE file: just enough of it to answer
 * "which types and members does this assembly define, and which does it reference elsewhere?".
 *
 * Signatures are decoded into canonical strings keyed on type NAMES, not tokens or assembly identity,
 * so a definition in one module compares equal to a reference from another even when the reference
 * reaches it through a facade such as `netstandard`.
 */

const TILDE_TABLE_COUNT = 64;

const T = {
  Module: 0x00,
  TypeRef: 0x01,
  TypeDef: 0x02,
  FieldPtr: 0x03,
  Field: 0x04,
  MethodPtr: 0x05,
  MethodDef: 0x06,
  ParamPtr: 0x07,
  Param: 0x08,
  InterfaceImpl: 0x09,
  MemberRef: 0x0a,
  Constant: 0x0b,
  CustomAttribute: 0x0c,
  FieldMarshal: 0x0d,
  DeclSecurity: 0x0e,
  ClassLayout: 0x0f,
  FieldLayout: 0x10,
  StandAloneSig: 0x11,
  EventMap: 0x12,
  EventPtr: 0x13,
  Event: 0x14,
  PropertyMap: 0x15,
  PropertyPtr: 0x16,
  Property: 0x17,
  MethodSemantics: 0x18,
  MethodImpl: 0x19,
  ModuleRef: 0x1a,
  TypeSpec: 0x1b,
  ImplMap: 0x1c,
  FieldRva: 0x1d,
  EncLog: 0x1e,
  EncMap: 0x1f,
  Assembly: 0x20,
  AssemblyProcessor: 0x21,
  AssemblyOs: 0x22,
  AssemblyRef: 0x23,
  AssemblyRefProcessor: 0x24,
  AssemblyRefOs: 0x25,
  File: 0x26,
  ExportedType: 0x27,
  ManifestResource: 0x28,
  NestedClass: 0x29,
  GenericParam: 0x2a,
  MethodSpec: 0x2b,
  GenericParamConstraint: 0x2c,
} as const;

type Coded = { bits: number; tables: number[] };
type Column = 1 | 2 | 4 | "s" | "g" | "b" | { table: number } | Coded;

const typeDefOrRef: Coded = { bits: 2, tables: [T.TypeDef, T.TypeRef, T.TypeSpec] };
const hasConstant: Coded = { bits: 2, tables: [T.Field, T.Param, T.Property] };
const hasCustomAttribute: Coded = {
  bits: 5,
  tables: [
    T.MethodDef,
    T.Field,
    T.TypeRef,
    T.TypeDef,
    T.Param,
    T.InterfaceImpl,
    T.MemberRef,
    T.Module,
    T.DeclSecurity,
    T.Property,
    T.Event,
    T.StandAloneSig,
    T.ModuleRef,
    T.TypeSpec,
    T.Assembly,
    T.AssemblyRef,
    T.File,
    T.ExportedType,
    T.ManifestResource,
    T.GenericParam,
    T.GenericParamConstraint,
    T.MethodSpec,
  ],
};
const hasFieldMarshal: Coded = { bits: 1, tables: [T.Field, T.Param] };
const hasDeclSecurity: Coded = { bits: 2, tables: [T.TypeDef, T.MethodDef, T.Assembly] };
const memberRefParent: Coded = { bits: 3, tables: [T.TypeDef, T.TypeRef, T.ModuleRef, T.MethodDef, T.TypeSpec] };
const hasSemantics: Coded = { bits: 1, tables: [T.Event, T.Property] };
const methodDefOrRef: Coded = { bits: 1, tables: [T.MethodDef, T.MemberRef] };
const memberForwarded: Coded = { bits: 1, tables: [T.Field, T.MethodDef] };
const implementation: Coded = { bits: 2, tables: [T.File, T.AssemblyRef, T.ExportedType] };
const customAttributeType: Coded = { bits: 3, tables: [T.MethodDef, T.MemberRef] };
const resolutionScope: Coded = { bits: 2, tables: [T.Module, T.ModuleRef, T.AssemblyRef, T.TypeRef] };
const typeOrMethodDef: Coded = { bits: 1, tables: [T.TypeDef, T.MethodDef] };

/** ECMA-335 II.22 column layouts. Every table is listed because rows must be skipped to reach later ones. */
const TABLE_COLUMNS: Record<number, Column[]> = {
  [T.Module]: [2, "s", "g", "g", "g"],
  [T.TypeRef]: [resolutionScope, "s", "s"],
  [T.TypeDef]: [4, "s", "s", typeDefOrRef, { table: T.Field }, { table: T.MethodDef }],
  [T.FieldPtr]: [{ table: T.Field }],
  [T.Field]: [2, "s", "b"],
  [T.MethodPtr]: [{ table: T.MethodDef }],
  [T.MethodDef]: [4, 2, 2, "s", "b", { table: T.Param }],
  [T.ParamPtr]: [{ table: T.Param }],
  [T.Param]: [2, 2, "s"],
  [T.InterfaceImpl]: [{ table: T.TypeDef }, typeDefOrRef],
  [T.MemberRef]: [memberRefParent, "s", "b"],
  [T.Constant]: [2, hasConstant, "b"],
  [T.CustomAttribute]: [hasCustomAttribute, customAttributeType, "b"],
  [T.FieldMarshal]: [hasFieldMarshal, "b"],
  [T.DeclSecurity]: [2, hasDeclSecurity, "b"],
  [T.ClassLayout]: [2, 4, { table: T.TypeDef }],
  [T.FieldLayout]: [4, { table: T.Field }],
  [T.StandAloneSig]: ["b"],
  [T.EventMap]: [{ table: T.TypeDef }, { table: T.Event }],
  [T.EventPtr]: [{ table: T.Event }],
  [T.Event]: [2, "s", typeDefOrRef],
  [T.PropertyMap]: [{ table: T.TypeDef }, { table: T.Property }],
  [T.PropertyPtr]: [{ table: T.Property }],
  [T.Property]: [2, "s", "b"],
  [T.MethodSemantics]: [2, { table: T.MethodDef }, hasSemantics],
  [T.MethodImpl]: [{ table: T.TypeDef }, methodDefOrRef, methodDefOrRef],
  [T.ModuleRef]: ["s"],
  [T.TypeSpec]: ["b"],
  [T.ImplMap]: [2, memberForwarded, "s", { table: T.ModuleRef }],
  [T.FieldRva]: [4, { table: T.Field }],
  [T.EncLog]: [4, 4],
  [T.EncMap]: [4],
  [T.Assembly]: [4, 2, 2, 2, 2, 4, "b", "s", "s"],
  [T.AssemblyProcessor]: [4],
  [T.AssemblyOs]: [4, 4, 4],
  [T.AssemblyRef]: [2, 2, 2, 2, 4, "b", "s", "s", "b"],
  [T.AssemblyRefProcessor]: [4, { table: T.AssemblyRef }],
  [T.AssemblyRefOs]: [4, 4, 4, { table: T.AssemblyRef }],
  [T.File]: [4, "s", "b"],
  [T.ExportedType]: [4, 4, "s", "s", implementation],
  [T.ManifestResource]: [4, 4, "s", implementation],
  [T.NestedClass]: [{ table: T.TypeDef }, { table: T.TypeDef }],
  [T.GenericParam]: [2, 2, typeOrMethodDef, "s"],
  [T.MethodSpec]: [methodDefOrRef, "b"],
  [T.GenericParamConstraint]: [{ table: T.GenericParam }, typeDefOrRef],
};

/** A type named from inside an assembly. `assembly: null` means the assembly doing the naming. */
export type TypeHandle = { key: string; assembly: string | null };

export type ClrType = {
  /** `Namespace.Outer/Inner`, with the arity suffix a generic type's metadata name carries. */
  key: string;
  base: (TypeHandle & { instantiated: boolean }) | null;
  interfaces: TypeHandle[];
  methods: Map<string, string[]>;
  fields: Map<string, string[]>;
};

export type ClrMemberRef = {
  parent: TypeHandle;
  name: string;
  kind: "method" | "field";
  signature: string;
};

export type ClrAssembly = {
  name: string;
  types: Map<string, ClrType>;
  /** Type forwards: type key -> assembly that now defines it. */
  forwards: Map<string, string>;
  typeRefs: TypeHandle[];
  memberRefs: ClrMemberRef[];
  /** MemberRefs on runtime-synthesised parents (arrays, generic parameters), which have no definition to find. */
  synthesisedRefs: number;
};

class Cursor {
  constructor(
    readonly data: Buffer,
    public pos: number,
  ) {}

  u8(): number {
    return this.data.readUInt8(this.pos++);
  }

  /** ECMA-335 II.23.2 compressed unsigned integer. */
  compressed(): number {
    const first = this.u8();
    if ((first & 0x80) === 0) return first;
    if ((first & 0xc0) === 0x80) return ((first & 0x3f) << 8) | this.u8();
    return ((first & 0x1f) * 0x1000000 + (this.u8() << 16)) | (this.u8() << 8) | this.u8();
  }

  more(): boolean {
    return this.pos < this.data.length;
  }
}

type Section = { virtualAddress: number; virtualSize: number; rawPointer: number; rawSize: number };

function readSections(pe: Buffer): { sections: Section[]; clrRva: number } | null {
  if (pe.length < 0x40 || pe.toString("latin1", 0, 2) !== "MZ") return null;
  const peOffset = pe.readUInt32LE(0x3c);
  if (peOffset + 24 > pe.length || pe.toString("latin1", peOffset, peOffset + 4) !== "PE\0\0") return null;
  const coff = peOffset + 4;
  const sectionCount = pe.readUInt16LE(coff + 2);
  const optionalSize = pe.readUInt16LE(coff + 16);
  const optional = coff + 20;
  const magic = pe.readUInt16LE(optional);
  const dataDirectories = optional + (magic === 0x20b ? 112 : 96);
  const directoryCount = pe.readUInt32LE(optional + (magic === 0x20b ? 108 : 92));
  if (directoryCount <= 14) return null;
  const clrRva = pe.readUInt32LE(dataDirectories + 14 * 8);
  if (clrRva === 0) return null;

  const sections: Section[] = [];
  const table = optional + optionalSize;
  for (let i = 0; i < sectionCount; i++) {
    const at = table + i * 40;
    sections.push({
      virtualSize: pe.readUInt32LE(at + 8),
      virtualAddress: pe.readUInt32LE(at + 12),
      rawSize: pe.readUInt32LE(at + 16),
      rawPointer: pe.readUInt32LE(at + 20),
    });
  }
  return { sections, clrRva };
}

function rvaToOffset(sections: Section[], rva: number): number {
  for (const s of sections) {
    if (rva >= s.virtualAddress && rva < s.virtualAddress + Math.max(s.virtualSize, s.rawSize)) {
      return rva - s.virtualAddress + s.rawPointer;
    }
  }
  throw new Error(`RVA 0x${rva.toString(16)} is outside every PE section`);
}

type Row = number[];
type Tables = Row[][];

type Heaps = { strings: Buffer; blob: Buffer };

function readStreams(pe: Buffer, root: number): { tilde: number; heaps: Heaps } {
  if (pe.readUInt32LE(root) !== 0x424a5342) throw new Error("metadata root has no BSJB signature");
  const versionLength = pe.readUInt32LE(root + 12);
  const streamCount = pe.readUInt16LE(root + 16 + versionLength + 2);
  let at = root + 16 + versionLength + 4;
  let tilde = -1;
  let strings: Buffer = Buffer.alloc(0);
  let blob: Buffer = Buffer.alloc(0);
  for (let i = 0; i < streamCount; i++) {
    const offset = pe.readUInt32LE(at);
    const size = pe.readUInt32LE(at + 4);
    let end = at + 8;
    while (pe[end] !== 0) end++;
    const name = pe.toString("latin1", at + 8, end);
    at = at + 8 + ((end - (at + 8) + 4) & ~3);
    if (name === "#~" || name === "#-") tilde = root + offset;
    else if (name === "#Strings") strings = pe.subarray(root + offset, root + offset + size);
    else if (name === "#Blob") blob = pe.subarray(root + offset, root + offset + size);
  }
  if (tilde < 0) throw new Error("metadata has no table stream");
  return { tilde, heaps: { strings, blob } };
}

function readTables(pe: Buffer, tilde: number): Tables {
  const heapSizes = pe.readUInt8(tilde + 6);
  const valid = pe.readBigUInt64LE(tilde + 8);
  let at = tilde + 24;
  const rowCounts = new Array<number>(TILDE_TABLE_COUNT).fill(0);
  for (let id = 0; id < TILDE_TABLE_COUNT; id++) {
    if ((valid >> BigInt(id)) & 1n) {
      rowCounts[id] = pe.readUInt32LE(at);
      at += 4;
    }
  }
  if (heapSizes & 0x40) at += 4; // the EnC "extra data" dword some writers emit in #- streams

  const stringSize = heapSizes & 0x01 ? 4 : 2;
  const guidSize = heapSizes & 0x02 ? 4 : 2;
  const blobSize = heapSizes & 0x04 ? 4 : 2;
  const columnSize = (column: Column): number => {
    if (typeof column === "number") return column;
    if (column === "s") return stringSize;
    if (column === "g") return guidSize;
    if (column === "b") return blobSize;
    if ("table" in column) return rowCounts[column.table] < 0x10000 ? 2 : 4;
    const largest = Math.max(...column.tables.map((id) => rowCounts[id]));
    return largest < 1 << (16 - column.bits) ? 2 : 4;
  };

  const tables: Tables = [];
  for (let id = 0; id < TILDE_TABLE_COUNT; id++) {
    const rows: Row[] = [];
    tables[id] = rows;
    if (rowCounts[id] === 0) continue;
    const columns = TABLE_COLUMNS[id];
    if (!columns) throw new Error(`metadata uses unknown table 0x${id.toString(16)}`);
    const sizes = columns.map(columnSize);
    for (let row = 0; row < rowCounts[id]; row++) {
      const values: Row = [];
      for (const size of sizes) {
        values.push(size === 1 ? pe.readUInt8(at) : size === 2 ? pe.readUInt16LE(at) : pe.readUInt32LE(at));
        at += size;
      }
      rows.push(values);
    }
  }
  return tables;
}

function decodeCoded(value: number, bits: number): { tag: number; row: number } {
  return { tag: value & ((1 << bits) - 1), row: value >>> bits };
}

/** Names the CLI signature grammar has its own element type for, however a compiler spelled them. */
const SPECIAL_TYPE_NAMES: Record<string, string> = { "System.Object": "object", "System.String": "string" };

const PRIMITIVES = new Map<number, string>([
  [0x01, "void"],
  [0x02, "bool"],
  [0x03, "char"],
  [0x04, "sbyte"],
  [0x05, "byte"],
  [0x06, "short"],
  [0x07, "ushort"],
  [0x08, "int"],
  [0x09, "uint"],
  [0x0a, "long"],
  [0x0b, "ulong"],
  [0x0c, "float"],
  [0x0d, "double"],
  [0x0e, "string"],
  [0x16, "typedref"],
  [0x18, "nint"],
  [0x19, "nuint"],
  [0x1c, "object"],
]);

class MetadataReader {
  private readonly typeRefHandles: TypeHandle[];
  private readonly typeDefKeys: string[];
  private readonly assemblyNames: string[];

  constructor(
    private readonly tables: Tables,
    private readonly heaps: Heaps,
  ) {
    this.assemblyNames = tables[T.AssemblyRef].map((row) => this.str(row[6]));
    this.typeDefKeys = this.buildTypeDefKeys();
    this.typeRefHandles = this.buildTypeRefHandles();
  }

  private str(offset: number): string {
    const { strings } = this.heaps;
    let end = offset;
    while (end < strings.length && strings[end] !== 0) end++;
    return strings.toString("utf8", offset, end);
  }

  private blob(offset: number): Cursor {
    const { blob } = this.heaps;
    const length = new Cursor(blob, offset);
    const size = length.compressed();
    return new Cursor(blob.subarray(length.pos, length.pos + size), 0);
  }

  private fullName(namespace: number, name: number): string {
    const ns = this.str(namespace);
    return ns ? `${ns}.${this.str(name)}` : this.str(name);
  }

  private buildTypeDefKeys(): string[] {
    const typeDefs = this.tables[T.TypeDef];
    const enclosing = new Map<number, number>();
    for (const [nested, outer] of this.tables[T.NestedClass]) enclosing.set(nested, outer);
    const keys: string[] = [];
    const keyOf = (rid: number): string => {
      const cached = keys[rid - 1];
      if (cached !== undefined) return cached;
      const row = typeDefs[rid - 1];
      const outer = enclosing.get(rid);
      const key = outer ? `${keyOf(outer)}/${this.str(row[1])}` : this.fullName(row[2], row[1]);
      keys[rid - 1] = key;
      return key;
    };
    typeDefs.forEach((_, index) => keyOf(index + 1));
    return keys;
  }

  private buildTypeRefHandles(): TypeHandle[] {
    const typeRefs = this.tables[T.TypeRef];
    const handles: TypeHandle[] = [];
    const handleOf = (rid: number): TypeHandle => {
      const cached = handles[rid - 1];
      if (cached) return cached;
      const row = typeRefs[rid - 1];
      const { tag, row: scope } = decodeCoded(row[0], resolutionScope.bits);
      let handle: TypeHandle;
      if (tag === 3 && scope > 0) {
        const outer = handleOf(scope);
        handle = { key: `${outer.key}/${this.str(row[1])}`, assembly: outer.assembly };
      } else {
        const assembly = tag === 2 && scope > 0 ? this.assemblyNames[scope - 1] : null;
        handle = { key: this.fullName(row[2], row[1]), assembly };
      }
      handles[rid - 1] = handle;
      return handle;
    };
    typeRefs.forEach((_, index) => handleOf(index + 1));
    return handles;
  }

  /** Resolve a TypeDefOrRef index. TypeSpecs yield the generic type they instantiate, or null. */
  private typeDefOrRefHandle(value: number): (TypeHandle & { instantiated: boolean }) | null {
    const { tag, row } = decodeCoded(value, typeDefOrRef.bits);
    if (row === 0) return null;
    if (tag === 0) return { key: this.typeDefKeys[row - 1], assembly: null, instantiated: false };
    if (tag === 1) return { ...this.typeRefHandles[row - 1], instantiated: false };
    const handle = this.typeSpecHandle(row);
    return handle ? { ...handle, instantiated: true } : null;
  }

  /** The generic type behind a TypeSpec; null for arrays, pointers and generic parameters. */
  private typeSpecHandle(row: number): TypeHandle | null {
    const cursor = this.blob(this.tables[T.TypeSpec][row - 1][0]);
    if (cursor.u8() !== 0x15) return null;
    cursor.u8(); // CLASS or VALUETYPE
    return this.encodedTypeHandle(cursor.compressed());
  }

  private encodedTypeHandle(encoded: number): TypeHandle {
    const { tag, row } = decodeCoded(encoded, 2);
    if (tag === 0) return { key: this.typeDefKeys[row - 1], assembly: null };
    if (tag === 1) return this.typeRefHandles[row - 1];
    return { key: this.typeSpecName(row), assembly: null };
  }

  private typeSpecName(row: number): string {
    return this.decodeType(this.blob(this.tables[T.TypeSpec][row - 1][0]));
  }

  private namedType(encoded: number): string {
    const { key } = this.encodedTypeHandle(encoded);
    return SPECIAL_TYPE_NAMES[key] ?? key;
  }

  private decodeType(c: Cursor): string {
    const element = c.u8();
    const primitive = PRIMITIVES.get(element);
    if (primitive) return primitive;
    switch (element) {
      case 0x0f:
        return `${this.decodeType(c)}*`;
      case 0x10:
        return `${this.decodeType(c)}&`;
      case 0x11:
      case 0x12:
        return this.namedType(c.compressed());
      case 0x13:
        return `!${c.compressed()}`;
      case 0x1e:
        return `!!${c.compressed()}`;
      case 0x14: {
        const inner = this.decodeType(c);
        const rank = c.compressed();
        const sizes = c.compressed();
        for (let i = 0; i < sizes; i++) c.compressed();
        const bounds = c.compressed();
        for (let i = 0; i < bounds; i++) c.compressed();
        return `${inner}[${",".repeat(Math.max(rank - 1, 0))}]`;
      }
      case 0x15: {
        c.u8(); // CLASS or VALUETYPE
        const generic = this.namedType(c.compressed());
        const count = c.compressed();
        const args: string[] = [];
        for (let i = 0; i < count; i++) args.push(this.decodeType(c));
        return `${generic}<${args.join(",")}>`;
      }
      case 0x1b:
        return `fnptr(${this.decodeMethodSignature(c)})`;
      case 0x1d:
        return `${this.decodeType(c)}[]`;
      case 0x1f:
        return `modreq(${this.namedType(c.compressed())}) ${this.decodeType(c)}`;
      case 0x20:
        return `modopt(${this.namedType(c.compressed())}) ${this.decodeType(c)}`;
      case 0x45:
        return this.decodeType(c);
      default:
        throw new Error(`unknown signature element 0x${element.toString(16)}`);
    }
  }

  /** `instance void (Foo,bool)`, with `<n>` after the kind on an n-ary generic method. */
  private decodeMethodSignature(c: Cursor): string {
    const convention = c.u8();
    const generic = convention & 0x10 ? `<${c.compressed()}>` : "";
    const count = c.compressed();
    const returns = this.decodeType(c);
    const params: string[] = [];
    for (let i = 0; i < count && c.more(); i++) {
      if (c.data[c.pos] === 0x41) break; // SENTINEL: vararg call-site extras are not part of the definition
      params.push(this.decodeType(c));
    }
    return `${convention & 0x20 ? "instance" : "static"}${generic} ${returns} (${params.join(",")})`;
  }

  private memberSignature(offset: number): { kind: "method" | "field"; signature: string } {
    const c = this.blob(offset);
    if (c.data[0] !== 0x06) return { kind: "method", signature: this.decodeMethodSignature(c) };
    c.u8();
    return { kind: "field", signature: this.decodeType(c) };
  }

  private memberRange(listColumn: number, typeIndex: number, memberCount: number): [number, number] {
    const typeDefs = this.tables[T.TypeDef];
    const start = typeDefs[typeIndex][listColumn];
    const end = typeIndex + 1 < typeDefs.length ? typeDefs[typeIndex + 1][listColumn] : memberCount + 1;
    return [start, end];
  }

  private readTypes(): Map<string, ClrType> {
    const { tables } = this;
    const interfaces = new Map<number, TypeHandle[]>();
    for (const [rid, iface] of tables[T.InterfaceImpl]) {
      const handle = this.typeDefOrRefHandle(iface);
      if (!handle) continue;
      interfaces.set(rid, [...(interfaces.get(rid) ?? []), handle]);
    }

    const collect = (target: Map<string, string[]>, row: Row, nameColumn: number, signatureColumn: number) => {
      const name = this.str(row[nameColumn]);
      const signature = this.memberSignature(row[signatureColumn]).signature;
      target.set(name, [...(target.get(name) ?? []), signature]);
    };

    const types = new Map<string, ClrType>();
    tables[T.TypeDef].forEach((row, index) => {
      const type: ClrType = {
        key: this.typeDefKeys[index],
        base: this.typeDefOrRefHandle(row[3]),
        interfaces: interfaces.get(index + 1) ?? [],
        methods: new Map(),
        fields: new Map(),
      };
      const fieldPtr = tables[T.FieldPtr];
      const [fieldStart, fieldEnd] = this.memberRange(4, index, tables[T.Field].length);
      for (let rid = fieldStart; rid < fieldEnd; rid++) {
        const real = fieldPtr.length > 0 ? fieldPtr[rid - 1][0] : rid;
        collect(type.fields, tables[T.Field][real - 1], 1, 2);
      }
      const methodPtr = tables[T.MethodPtr];
      const [methodStart, methodEnd] = this.memberRange(5, index, tables[T.MethodDef].length);
      for (let rid = methodStart; rid < methodEnd; rid++) {
        const real = methodPtr.length > 0 ? methodPtr[rid - 1][0] : rid;
        collect(type.methods, tables[T.MethodDef][real - 1], 3, 4);
      }
      types.set(type.key, type);
    });
    return types;
  }

  private readForwards(): Map<string, string> {
    const rows = this.tables[T.ExportedType];
    const forwards = new Map<string, string>();
    const keys: string[] = [];
    const keyOf = (rid: number): string => {
      const cached = keys[rid - 1];
      if (cached !== undefined) return cached;
      const row = rows[rid - 1];
      const { tag, row: target } = decodeCoded(row[4], implementation.bits);
      const key = tag === 2 ? `${keyOf(target)}/${this.str(row[2])}` : this.fullName(row[3], row[2]);
      keys[rid - 1] = key;
      return key;
    };
    rows.forEach((row, index) => {
      const key = keyOf(index + 1);
      const { tag, row: target } = decodeCoded(row[4], implementation.bits);
      if (tag === 1) forwards.set(key, this.assemblyNames[target - 1]);
    });
    return forwards;
  }

  private readMemberRefs(): { memberRefs: ClrMemberRef[]; synthesisedRefs: number } {
    const memberRefs: ClrMemberRef[] = [];
    let synthesisedRefs = 0;
    for (const row of this.tables[T.MemberRef]) {
      const { tag, row: parentRow } = decodeCoded(row[0], memberRefParent.bits);
      let parent: TypeHandle | null = null;
      if (tag === 1) parent = this.typeRefHandles[parentRow - 1];
      else if (tag === 4) parent = this.typeSpecHandle(parentRow);
      else continue; // TypeDef / ModuleRef / MethodDef parents stay inside this module
      if (!parent) {
        synthesisedRefs++;
        continue;
      }
      memberRefs.push({ parent, name: this.str(row[1]), ...this.memberSignature(row[2]) });
    }
    return { memberRefs, synthesisedRefs };
  }

  read(): ClrAssembly {
    const assemblyRow = this.tables[T.Assembly][0];
    return {
      name: assemblyRow ? this.str(assemblyRow[7]) : "",
      types: this.readTypes(),
      forwards: this.readForwards(),
      typeRefs: this.typeRefHandles,
      ...this.readMemberRefs(),
    };
  }
}

/** Parse a managed assembly. Returns null for a file that is not a .NET PE (e.g. a native DLL). */
export function readClrAssembly(pe: Buffer): ClrAssembly | null {
  const layout = readSections(pe);
  if (!layout) return null;
  const { sections, clrRva } = layout;
  const metadataRva = pe.readUInt32LE(rvaToOffset(sections, clrRva) + 8);
  const root = rvaToOffset(sections, metadataRva);
  const { tilde, heaps } = readStreams(pe, root);
  return new MetadataReader(readTables(pe, tilde), heaps).read();
}
