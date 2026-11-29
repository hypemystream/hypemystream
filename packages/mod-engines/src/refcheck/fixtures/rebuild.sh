#!/usr/bin/env bash
# Regenerates the fixture DLLs from src/ with the .NET SDK. Only needed when src/ changes; the tests read
# the committed DLLs. Builds in a temp folder so no bin/obj lands in the repo.
set -euo pipefail

native_path() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }

here="$(native_path "$(cd "$(dirname "$0")" && pwd)")"
work="$(native_path "$(mktemp -d)")"
trap 'rm -rf "$work"' EXIT

compile() { # <output name> <assembly name> <defines> <extra csproj items> <source...>
  local name="$1" assembly="$2" defines="$3" items="$4"
  shift 4
  mkdir -p "$work/$name"
  cp "$@" "$work/$name/"
  cat >"$work/$name/$name.csproj" <<EOF
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>netstandard2.0</TargetFramework>
    <AssemblyName>$assembly</AssemblyName>
    <DefineConstants>$defines</DefineConstants>
    <DebugType>none</DebugType>
    <Deterministic>true</Deterministic>
    <GenerateAssemblyInfo>false</GenerateAssemblyInfo>
  </PropertyGroup>
  <ItemGroup>$items</ItemGroup>
</Project>
EOF
  dotnet build "$work/$name/$name.csproj" -c Release -o "$work/$name/out" -v quiet -nologo
  cp "$work/$name/out/$assembly.dll" "$here/$name.dll"
}

compile game-v1 Assembly-CSharp "" "" "$here/src/Game.cs"
compile firstpass Assembly-CSharp-firstpass "" "" "$here/src/Firstpass.cs"
compile game-v2 Assembly-CSharp "V2" \
  "<ProjectReference Include=\"$work/firstpass/firstpass.csproj\" />" "$here/src/Game.cs"
compile mod FixtureMod "" "<Reference Include=\"Assembly-CSharp\"><HintPath>$here/game-v1.dll</HintPath></Reference>" \
  "$here/src/Mod.cs"
