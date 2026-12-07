"""Makes the Android signing key for the APK build, once. Run it yourself: it asks for the password.

Usage: python -I scripts/make_keystore.py

Writes to ~/ddn-apk-key/ (outside the repo):
- personnel-audit.p12        the key. Back it up. Losing it means phones must uninstall the app (and lose its data) to update.
- keystore.b64.txt           paste into the GitHub secret ANDROID_KEYSTORE_B64
- seed.b64.txt               src/data/seed.json gzipped (GitHub secrets max 48 KB), paste into the GitHub secret SEED_JSON_B64
"""
import base64
import datetime
import getpass
import gzip
import pathlib

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

ALIAS = b"upload"  # the workflow signs with this alias


def build(password: str) -> bytes:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Personnel Audit Checklist")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name).issuer_name(name).public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now).not_valid_after(now + datetime.timedelta(days=365 * 30))
        .sign(key, hashes.SHA256())
    )
    return pkcs12.serialize_key_and_certificates(
        ALIAS, key, cert, None, serialization.BestAvailableEncryption(password.encode())
    )


def main() -> None:
    out = pathlib.Path.home() / "ddn-apk-key"
    if (out / "personnel-audit.p12").exists():
        raise SystemExit(f"{out / 'personnel-audit.p12'} already exists. Keep using it, never replace it.")
    pw = getpass.getpass("New key password (at least 8 characters): ")
    if len(pw) < 8 or pw != getpass.getpass("Type it again: "):
        raise SystemExit("Passwords are shorter than 8 characters or do not match. Nothing written.")
    seed = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "seed.json"
    out.mkdir()
    ks = build(pw)
    (out / "personnel-audit.p12").write_bytes(ks)
    (out / "keystore.b64.txt").write_text(base64.b64encode(ks).decode())
    (out / "seed.b64.txt").write_text(base64.b64encode(gzip.compress(seed.read_bytes())).decode())
    print(f"Done. Files are in {out}. Add the 3 GitHub secrets as in docs/build-apk.md.")


if __name__ == "__main__":
    main()
