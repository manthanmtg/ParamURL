#!/usr/bin/env python3
"""
Build script for the ParamURL Chrome Extension.

Creates distribution-ready .zip and .crx packages from the extension source files.
The .zip is suitable for Chrome Web Store upload. The .crx is a signed package
for direct distribution (requires a PEM private key).

Usage:
    python build.py                         # Build .zip only
    python build.py --crx                   # Build .zip and unsigned .crx
    python build.py --crx --key key.pem     # Build .zip and signed .crx
    python build.py --key key.pem --gen-key # Generate a new PEM key, then build both
    python build.py --output-dir dist       # Write artifacts to dist/
    python build.py --clean                 # Remove previous build artifacts

Requirements:
    Python 3.8+, no external dependencies.
    Signing a .crx requires OpenSSL on PATH (ships with macOS/Linux; on Windows,
    install Git for Windows or OpenSSL separately).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

# ── Configuration ──────────────────────────────────────────

EXTENSION_FILES: list[str] = [
    "manifest.json",
    "popup.html",
    "popup.css",
    "popup.js",
    "background.js",
    "icons/icon16.png",
    "icons/icon48.png",
    "icons/icon128.png",
]

CRX3_MAGIC = b"Cr24"
CRX3_VERSION = 3

# ── Helpers ────────────────────────────────────────────────


def project_root() -> Path:
    return Path(__file__).resolve().parent


def read_manifest(root: Path) -> dict:
    manifest_path = root / "manifest.json"
    if not manifest_path.exists():
        fatal(f"manifest.json not found in {root}")
    with open(manifest_path, "r", encoding="utf-8") as f:
        return json.load(f)


def artifact_name(manifest: dict) -> str:
    name = manifest.get("name", "extension").lower().replace(" ", "-")
    version = manifest.get("version", "0.0.0")
    return f"{name}-v{version}"


def validate_sources(root: Path) -> list[Path]:
    """Verify all required extension files exist and return their paths."""
    missing = []
    resolved = []
    for rel in EXTENSION_FILES:
        path = root / rel
        if not path.exists():
            missing.append(rel)
        else:
            resolved.append(path)

    if missing:
        fatal(
            "Missing required files:\n"
            + "\n".join(f"  - {m}" for m in missing)
            + "\n\nEnsure you run this script from the project root."
        )
    return resolved


def fatal(message: str) -> None:
    print(f"\n  ERROR: {message}\n", file=sys.stderr)
    sys.exit(1)


def success(message: str) -> None:
    print(f"  OK  {message}")


def info(message: str) -> None:
    print(f"  ..  {message}")


# ── ZIP ────────────────────────────────────────────────────


def build_zip(root: Path, output_dir: Path, base_name: str) -> Path:
    """Create a .zip suitable for Chrome Web Store upload."""
    zip_path = output_dir / f"{base_name}.zip"
    output_dir.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in EXTENSION_FILES:
            src = root / rel
            zf.write(src, rel)

    size_kb = zip_path.stat().st_size / 1024
    success(f"ZIP created: {zip_path}  ({size_kb:.1f} KB)")
    return zip_path


# ── CRX3 ───────────────────────────────────────────────────


def find_openssl() -> str | None:
    return shutil.which("openssl")


def generate_key(key_path: Path) -> None:
    """Generate a new RSA-2048 PEM private key via OpenSSL."""
    openssl = find_openssl()
    if not openssl:
        fatal("OpenSSL not found on PATH. Install it to generate or sign with a key.")

    if key_path.exists():
        fatal(f"Key file already exists: {key_path}\nRemove it first or use a different path.")

    subprocess.run(
        [openssl, "genrsa", "-out", str(key_path), "2048"],
        check=True,
        capture_output=True,
    )
    key_path.chmod(0o600)
    success(f"Private key generated: {key_path}")


def get_public_key_der(openssl: str, key_path: Path) -> bytes:
    """Extract DER-encoded public key from a PEM private key."""
    result = subprocess.run(
        [openssl, "rsa", "-pubout", "-outform", "DER", "-in", str(key_path)],
        capture_output=True,
        check=True,
    )
    return result.stdout


def sign_data(openssl: str, key_path: Path, data: bytes) -> bytes:
    """Sign data with RSA-SHA256 using the given PEM key."""
    with tempfile.NamedTemporaryFile(delete=False, suffix=".bin") as tmp:
        tmp.write(data)
        tmp_path = tmp.name

    sig_path = tmp_path + ".sig"
    try:
        subprocess.run(
            [
                openssl, "dgst", "-sha256", "-sign", str(key_path),
                "-out", sig_path, tmp_path,
            ],
            check=True,
            capture_output=True,
        )
        with open(sig_path, "rb") as f:
            return f.read()
    finally:
        for p in (tmp_path, sig_path):
            try:
                os.unlink(p)
            except OSError:
                pass


def build_crx_signed(zip_path: Path, key_path: Path, output_dir: Path, base_name: str) -> Path:
    """Build a signed CRX3 package from a .zip and PEM key."""
    openssl = find_openssl()
    if not openssl:
        fatal("OpenSSL not found on PATH. Required for signed .crx builds.")

    if not key_path.exists():
        fatal(f"Key file not found: {key_path}")

    zip_data = zip_path.read_bytes()
    public_key_der = get_public_key_der(openssl, key_path)
    signature = sign_data(openssl, key_path, zip_data)

    crx_path = output_dir / f"{base_name}.crx"
    with open(crx_path, "wb") as f:
        f.write(CRX3_MAGIC)
        f.write(struct.pack("<I", CRX3_VERSION))

        # CRX3 header: simplified signed-data proto
        # Field 2 (sha256_with_rsa): key (field 1) + signature (field 2)
        key_field = _proto_bytes(1, public_key_der)
        sig_field = _proto_bytes(2, signature)
        proof = _proto_bytes(2, key_field + sig_field)
        header = proof

        f.write(struct.pack("<I", len(header)))
        f.write(header)
        f.write(zip_data)

    size_kb = crx_path.stat().st_size / 1024
    success(f"CRX created (signed): {crx_path}  ({size_kb:.1f} KB)")

    ext_id = _extension_id_from_key(public_key_der)
    info(f"Extension ID: {ext_id}")

    return crx_path


def build_crx_unsigned(zip_path: Path, output_dir: Path, base_name: str) -> Path:
    """Build an unsigned CRX3 package (no key required, cannot be installed directly)."""
    zip_data = zip_path.read_bytes()

    crx_path = output_dir / f"{base_name}.crx"
    with open(crx_path, "wb") as f:
        f.write(CRX3_MAGIC)
        f.write(struct.pack("<I", CRX3_VERSION))
        f.write(struct.pack("<I", 0))  # empty header
        f.write(zip_data)

    size_kb = crx_path.stat().st_size / 1024
    success(f"CRX created (unsigned): {crx_path}  ({size_kb:.1f} KB)")
    info("Note: unsigned .crx files cannot be installed directly in Chrome.")
    info("Use --key to sign, or upload the .zip to the Chrome Web Store.")

    return crx_path


def _proto_bytes(field_number: int, data: bytes) -> bytes:
    """Minimal protobuf: length-delimited field."""
    tag = (field_number << 3) | 2
    return _varint(tag) + _varint(len(data)) + data


def _varint(value: int) -> bytes:
    out = bytearray()
    while value > 0x7F:
        out.append((value & 0x7F) | 0x80)
        value >>= 7
    out.append(value & 0x7F)
    return bytes(out)


def _extension_id_from_key(public_key_der: bytes) -> str:
    digest = hashlib.sha256(public_key_der).hexdigest()[:32]
    return "".join(chr(ord("a") + int(c, 16)) for c in digest)


# ── Clean ──────────────────────────────────────────────────


def clean(output_dir: Path) -> None:
    """Remove build output directory."""
    if output_dir.exists():
        shutil.rmtree(output_dir)
        success(f"Cleaned: {output_dir}")
    else:
        info(f"Nothing to clean ({output_dir} does not exist)")


# ── CLI ────────────────────────────────────────────────────


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="build.py",
        description="Package the ParamURL Chrome Extension for distribution.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
examples:
  python build.py                           Build .zip only (for Web Store)
  python build.py --crx                     Build .zip + unsigned .crx
  python build.py --crx --key key.pem       Build .zip + signed .crx
  python build.py --gen-key --key key.pem   Generate key, then build .zip + .crx
  python build.py --clean                   Remove build artifacts
        """,
    )
    parser.add_argument(
        "--crx",
        action="store_true",
        help="Also build a .crx package (unsigned unless --key is provided)",
    )
    parser.add_argument(
        "--key",
        type=Path,
        metavar="PEM_FILE",
        help="Path to PEM private key for signing the .crx",
    )
    parser.add_argument(
        "--gen-key",
        action="store_true",
        help="Generate a new PEM private key (use with --key to set the output path)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("dist"),
        metavar="DIR",
        help="Output directory for build artifacts (default: dist/)",
    )
    parser.add_argument(
        "--clean",
        action="store_true",
        help="Remove build output directory and exit",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    root = project_root()
    output_dir = root / args.output_dir

    print()
    print("  ParamURL — Build")
    print("  " + "─" * 36)

    if args.clean:
        clean(output_dir)
        print()
        return

    validate_sources(root)
    manifest = read_manifest(root)
    base_name = artifact_name(manifest)

    info(f"Version:  {manifest.get('version')}")
    info(f"Output:   {output_dir}/")
    print()

    if args.gen_key:
        key_path = args.key or root / "key.pem"
        generate_key(key_path)
        args.key = key_path
        args.crx = True

    zip_path = build_zip(root, output_dir, base_name)

    if args.crx or args.key:
        if args.key:
            build_crx_signed(zip_path, args.key, output_dir, base_name)
        else:
            build_crx_unsigned(zip_path, output_dir, base_name)

    print()
    print("  Done.")
    print()


if __name__ == "__main__":
    main()
