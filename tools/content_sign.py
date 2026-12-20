#!/usr/bin/env python3
"""Signs www/content.js, the list of content files the apps pull from the site (app.js contentSync).

The apps keep the files that list names and run them at the next start, so the list must come from Pearls and from
nobody else, even if someone could change what the site serves (security audit S4, 20 Dec 2026). The list is signed
with an ECDSA P-256 key; the public half is built into the apps (CONTENT_KEY in www/content-apply.js) and the apps
refuse a list whose signature doesn't check. Only openssl is needed.

  python3 tools/content_sign.py keygen    once, on Curió's Mac: puts the public key in www/content-apply.js and prints
                                          the private key. Paste the private key into GitHub → Settings → Secrets and
                                          variables → Actions → New repository secret, name CONTENT_SIGNING_KEY.
                                          It is never written to a file. Then commit content-apply.js.
  python3 tools/content_sign.py sign      signs www/content.js with $CONTENT_SIGNING_KEY (the daily refresh runs this)
  python3 tools/content_sign.py verify    checks www/content.js against the key in content-apply.js
  python3 tools/content_sign.py check     checks $CONTENT_SIGNING_KEY: it signs, and matches content-apply.js
"""
import base64, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(HERE, "www", "content.js")
APPLY = os.path.join(HERE, "www", "content-apply.js")
PAY = re.compile(r"window\.PEARLS_CONTENT = (\{.*?\});\n", re.S)
SIG = re.compile(r'window\.PEARLS_CONTENT_SIG = "[^"]*";\n?')
KEY = re.compile(r'(var CONTENT_KEY = ")([^"]*)(";)')


def payload(text):
    m = PAY.search(text)
    if not m: raise SystemExit("content.js has an unexpected shape")
    return m.group(1)


def der_to_raw(der):
    """openssl writes ECDSA signatures as DER (SEQUENCE of two INTEGERs); WebCrypto wants r || s, 32 bytes each."""
    assert der[0] == 0x30
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)
    out = b""
    for _ in range(2):
        assert der[i] == 0x02
        n = der[i + 1]; v = der[i + 2:i + 2 + n]; i += 2 + n
        out += v.lstrip(b"\0").rjust(32, b"\0")
    return out


def raw_to_der(raw):
    def integer(b):
        b = b.lstrip(b"\0") or b"\0"
        if b[0] & 0x80: b = b"\0" + b
        return b"\x02" + bytes([len(b)]) + b
    body = integer(raw[:32]) + integer(raw[32:])
    return b"\x30" + bytes([len(body)]) + body


class SigningError(Exception):
    """The key in CONTENT_SIGNING_KEY can't sign, or signs with a key the apps don't have. The message says which."""


def openssl(args, data=None):
    r = subprocess.run(["openssl"] + args, input=data, capture_output=True)
    if r.returncode:
        raise SigningError("openssl " + args[0] + ": " + (r.stderr.decode(errors="replace").strip().splitlines() or ["failed"])[0])
    return r.stdout


def tidy_pem(pem):
    """A secret pasted into a web form often loses its line breaks (or gets \\n typed in, or quotes around it): put them back.
    The key itself is never changed, only how it is laid out."""
    s = pem.strip().strip("\"'").replace("\\n", "\n").replace("\r", "")
    m = re.search(r"-----BEGIN ([A-Z ]+)-----(.*?)-----END \1-----", s, re.S)
    if not m: return s + "\n"
    body = re.sub(r"\s+", "", m.group(2))
    return f"-----BEGIN {m.group(1)}-----\n" + "\n".join(body[i:i + 64] for i in range(0, len(body), 64)) + f"\n-----END {m.group(1)}-----\n"


def check_pem(pem):
    """Says in words what is wrong with a pasted key, before openssl is asked to use it."""
    if "PRIVATE KEY-----" not in pem:
        if "PUBLIC KEY" in pem: return "the secret holds the public key; it needs the private key that keygen printed"
        return "the secret has no -----BEGIN PRIVATE KEY----- line; paste everything keygen printed, BEGIN and END lines included"
    if "-----END" not in pem: return "the secret has no END line; it was cut off when pasted"
    return ""


def sign_text(text, pem, spki_b64=None):
    """Returns content.js with a fresh signature line (or none, without a key). Raises SigningError when the key can't
    sign, or signs with a key other than the one built into the apps (content-apply.js), which would be refused anyway."""
    text = SIG.sub("", text)
    if not pem: return text
    pem = tidy_pem(pem)
    bad = check_pem(pem)
    if bad: raise SigningError(bad)
    with tempfile.NamedTemporaryFile("w", suffix=".pem", delete=False) as f:
        f.write(pem); key = f.name
    try:
        os.chmod(key, 0o600)
        der = openssl(["dgst", "-sha256", "-sign", key], payload(text).encode())
    finally:
        os.unlink(key)
    sig = base64.b64encode(der_to_raw(der)).decode()
    out = text + f'window.PEARLS_CONTENT_SIG = "{sig}";\n'
    spki_b64 = bundled_key() if spki_b64 is None else spki_b64
    if spki_b64 and not verify_text(out, spki_b64):
        raise SigningError("the key signs, but it isn't the one in www/content-apply.js (the apps would refuse it); "
                           "paste the private key from the same keygen run that wrote content-apply.js")
    return out


def verify_text(text, spki_b64):
    m = re.search(r'window\.PEARLS_CONTENT_SIG = "([^"]+)";', text)
    if not m or not spki_b64: return False
    with tempfile.TemporaryDirectory() as d:
        pub, sig = os.path.join(d, "pub.der"), os.path.join(d, "sig.der")
        open(pub, "wb").write(base64.b64decode(spki_b64)); open(sig, "wb").write(raw_to_der(base64.b64decode(m.group(1))))
        r = subprocess.run(["openssl", "dgst", "-sha256", "-keyform", "DER", "-verify", pub, "-signature", sig],
                           input=payload(text).encode(), capture_output=True)
        return r.returncode == 0


def bundled_key():
    m = KEY.search(open(APPLY).read())
    return m.group(2) if m else ""


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "keygen":
        if bundled_key() and "--replace" not in sys.argv:
            raise SystemExit("content-apply.js already has a key. Add --replace to make a new one (apps built with the old key "
                             "will then refuse updates until they are updated).")
        pem = openssl(["ecparam", "-name", "prime256v1", "-genkey", "-noout"])
        pem = openssl(["pkcs8", "-topk8", "-nocrypt"], pem)
        spki = base64.b64encode(openssl(["pkey", "-pubout", "-outform", "DER"], pem)).decode()
        sign_text(open(CONTENT).read(), pem.decode(), spki)   # a test signature, checked against the new public key
        t = open(APPLY).read(); open(APPLY, "w").write(KEY.sub(lambda m: m.group(1) + spki + m.group(3), t, count=1))
        print("Public key written to www/content-apply.js. The private key follows: paste all of it into the GitHub secret "
              "CONTENT_SIGNING_KEY, then close this window. It is not saved anywhere.\n", file=sys.stderr)
        sys.stdout.write(pem.decode())
    elif cmd == "sign":
        pem = os.environ.get("CONTENT_SIGNING_KEY", "")
        t = open(CONTENT).read()
        try: s = sign_text(t, pem)
        except SigningError as e: raise SystemExit("content.js not signed: " + str(e))
        if s != t: open(CONTENT, "w").write(s)
        print("content.js signed" if pem else "no CONTENT_SIGNING_KEY: content.js left unsigned, so the apps won't take it")
    elif cmd == "check":
        try: sign_text(open(CONTENT).read(), os.environ.get("CONTENT_SIGNING_KEY", "") or "missing")
        except SigningError as e: raise SystemExit("key not usable: " + str(e))
        print("key good: it signs, and the apps' key in content-apply.js accepts it")
    elif cmd == "verify":
        ok = verify_text(open(CONTENT).read(), bundled_key())
        print("content.js signature: " + ("good" if ok else "missing or wrong")); sys.exit(0 if ok else 1)
    else:
        print(__doc__); sys.exit(2)


if __name__ == "__main__":
    main()
