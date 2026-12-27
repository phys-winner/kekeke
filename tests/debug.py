"""Generate a deliberately public test identity. Replacing it breaks updates."""
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization as s
from cryptography.hazmat.primitives.asymmetric import rsa
from datetime import datetime,timezone
from base64 import b64encode
from pathlib import Path
import json

key=rsa.generate_private_key(65537,2048)
name=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,"kekeke Test Only")])
cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name)
      .public_key(key.public_key()).serial_number(1)
      .not_valid_before(datetime(2020,1,1,tzinfo=timezone.utc))
      .not_valid_after(datetime(2050,1,1,tzinfo=timezone.utc))
      .sign(key,hashes.SHA256()))
spki=key.public_key().public_bytes(s.Encoding.DER,s.PublicFormat.SubjectPublicKeyInfo)
data=dict(pkcs8=key.private_bytes(s.Encoding.DER,s.PrivateFormat.PKCS8,s.NoEncryption()),
          spki=spki,der=cert.public_bytes(s.Encoding.DER))
out={k:b64encode(v).decode() for k,v in data.items()}
Path("docs/test-key.js").write_text("// Intentionally public debug key. Never use for distribution.\nexport default "+json.dumps(out,indent=2)+"\n")
