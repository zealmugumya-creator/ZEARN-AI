"""
skill_cybersec_defense.py  (ENRICHED v2)
─────────────────────────────────────────
Deep defensive cybersecurity knowledge for your AI.
PURPOSE: Understand threats to BUILD better defenses.

Covers:
  - OWASP Top 10 with full remediation guidance
  - CVE lookup (NIST NVD public API)
  - Password strength analysis
  - Hash identification
  - Encoding detection & decoding
  - SSL/TLS certificate inspection
  - Security headers reference
  - Cryptography concepts & recommendations
  - Network security concepts
  - Cloud security best practices
  - Secure coding patterns
  - Compliance frameworks reference
  - Threat modeling (STRIDE)
  - Incident response playbook
  - Security tool reference

SETUP: pip install requests cryptography bcrypt
"""

import re, json, hashlib, base64, math, datetime, ssl, socket
from pathlib import Path

try:
    import requests
    REQUESTS_OK = True
except ImportError:
    REQUESTS_OK = False


# ═══════════════════════════════════════════════════
#  SECTION 1 — OWASP TOP 10 (FULL)
# ═══════════════════════════════════════════════════

OWASP_TOP_10 = {
    "A01_Broken_Access_Control": {
        "rank": 1, "severity": "Critical",
        "description": "Users act outside their intended permissions.",
        "examples": [
            "Accessing another user's data by changing ID in URL (/user/123 → /user/456)",
            "Elevation of privilege from user to admin",
            "CORS misconfiguration allowing unauthorised API access",
            "Force browsing to authenticated pages without login",
        ],
        "defense": [
            "Enforce access control server-side on every request.",
            "Deny by default — explicitly grant permissions.",
            "Implement ownership checks: users can only access their own data.",
            "Use UUIDs instead of sequential IDs to prevent enumeration.",
            "Log access control failures and alert on repeated failures.",
            "Rate-limit API responses to reduce automated harvesting.",
            "Disable directory listing on web servers.",
        ],
        "testing": "Try accessing resources with a different user's token or no token."
    },
    "A02_Cryptographic_Failures": {
        "rank": 2, "severity": "Critical",
        "description": "Weak or missing encryption exposes sensitive data.",
        "examples": [
            "Passwords stored in plain text or with MD5/SHA1",
            "Data transmitted over HTTP instead of HTTPS",
            "Weak cipher suites (DES, RC4, export-grade crypto)",
            "Hardcoded encryption keys",
            "Insufficient key length (RSA <2048, AES <128)",
        ],
        "defense": [
            "Use bcrypt/argon2id for passwords — never MD5/SHA1.",
            "TLS 1.2+ for all data in transit. Disable TLS 1.0, 1.1, SSLv3.",
            "AES-256-GCM for symmetric encryption at rest.",
            "RSA-2048+ or ECC P-256+ for asymmetric operations.",
            "Generate strong random keys using a CSPRNG.",
            "Store keys in a secrets manager (Vault, AWS KMS), never in code.",
            "Implement perfect forward secrecy (ECDHE key exchange).",
        ],
    },
    "A03_Injection": {
        "rank": 3, "severity": "Critical",
        "description": "Untrusted data sent to an interpreter as a command.",
        "types": {
            "SQL_Injection":     "User input embedded in SQL query.",
            "Command_Injection": "Input passed to OS shell commands.",
            "LDAP_Injection":    "Input embedded in LDAP queries.",
            "XPath_Injection":   "Input embedded in XPath expressions.",
            "NoSQL_Injection":   "JSON/operator injection in MongoDB etc.",
            "SSTI":              "Server-Side Template Injection.",
            "Log_Injection":     "Injecting newlines/commands into log files.",
        },
        "defense": [
            "Use parameterised queries / prepared statements for all DB calls.",
            "Use an ORM safely — still validate input.",
            "Use allowlist input validation.",
            "Escape all user-supplied data for the target interpreter.",
            "Use LIMIT to restrict SQL result sets.",
            "Run DB as least-privileged user.",
            "Use stored procedures (carefully — they can still be vulnerable).",
        ],
        "example_fix": {
            "vulnerable": "cursor.execute(f\"SELECT * FROM users WHERE id={user_id}\")",
            "safe":       "cursor.execute(\"SELECT * FROM users WHERE id = %s\", (user_id,))"
        }
    },
    "A04_Insecure_Design": {
        "rank": 4, "severity": "High",
        "description": "Missing or ineffective security controls in design phase.",
        "examples": [
            "No rate limiting on password reset — allows enumeration.",
            "Credential recovery via security questions (guessable).",
            "No MFA requirement for sensitive operations.",
            "Business logic flaws — negative quantities in shopping cart.",
        ],
        "defense": [
            "Threat model every feature before building.",
            "Use secure design patterns and reference architectures.",
            "Write security requirements alongside functional requirements.",
            "Use abuse cases in addition to use cases.",
            "Limit resource consumption per user.",
        ],
    },
    "A05_Security_Misconfiguration": {
        "rank": 5, "severity": "High",
        "description": "Improperly configured permissions, settings, or services.",
        "examples": [
            "Default credentials left unchanged (admin/admin).",
            "Verbose error messages exposing stack traces.",
            "Unnecessary features enabled (directory listing, debug mode).",
            "Cloud storage buckets publicly accessible.",
            "Missing security headers.",
            "Outdated software with known vulnerabilities.",
        ],
        "defense": [
            "Maintain hardened baseline configurations.",
            "Automated config audits in CI/CD pipeline.",
            "Minimal platform — remove unused features, components, docs.",
            "Review and update configurations regularly.",
            "Segment application architecture.",
            "Use Infrastructure as Code — version-controlled, reviewable.",
        ],
    },
    "A06_Vulnerable_Components": {
        "rank": 6, "severity": "High",
        "description": "Components with known vulnerabilities used in production.",
        "examples": [
            "Log4Shell (CVE-2021-44228) — critical RCE in Log4j.",
            "Heartbleed (CVE-2014-0160) — OpenSSL memory leak.",
            "Struts2 RCE exploited in Equifax breach.",
        ],
        "defense": [
            "Maintain inventory of all components and versions.",
            "Monitor CVE feeds and security advisories for your stack.",
            "Remove unused dependencies.",
            "Only use components from official sources.",
            "Prefer signed packages.",
            "Automate: npm audit, pip-audit, Dependabot, Snyk.",
        ],
    },
    "A07_Auth_Failures": {
        "rank": 7, "severity": "Critical",
        "description": "Broken authentication allows account compromise.",
        "examples": [
            "Weak passwords permitted (min 4 chars).",
            "Credential stuffing not blocked.",
            "Session tokens in URLs (exposed in logs).",
            "Sessions not invalidated after logout.",
            "No MFA for sensitive operations.",
        ],
        "defense": [
            "Multi-factor authentication (MFA/2FA) — especially for admin.",
            "Implement account lockout or CAPTCHA after N failures.",
            "Do not ship with default credentials.",
            "Use server-side session management with secure, random tokens.",
            "Invalidate sessions on logout and after idle timeout.",
            "Use breached password detection (HIBP API).",
        ],
    },
    "A08_Software_Integrity_Failures": {
        "rank": 8, "severity": "High",
        "description": "Code and data integrity not verified — supply chain attacks.",
        "examples": [
            "Unsigned software updates installed automatically.",
            "Insecure deserialization of untrusted objects.",
            "SolarWinds supply chain attack via build pipeline compromise.",
            "Typosquatting — malicious npm/pip package with similar name.",
        ],
        "defense": [
            "Verify integrity of downloaded packages (checksums, signatures).",
            "Sign all build artifacts and verify signatures.",
            "Secure CI/CD pipeline — restrict who can modify build scripts.",
            "Use lock files (package-lock.json, Pipfile.lock).",
            "Never deserialize data from untrusted sources.",
        ],
    },
    "A09_Logging_Failures": {
        "rank": 9, "severity": "Medium",
        "description": "Insufficient logging prevents breach detection and response.",
        "examples": [
            "Login failures not logged.",
            "No alerts on multiple failed logins.",
            "Logs stored only locally — deleted by attacker.",
            "Log messages contain sensitive data (passwords in URLs).",
        ],
        "defense": [
            "Log all authentication events (success and failure).",
            "Log all access control failures.",
            "Log with sufficient context: who, what, when, from where.",
            "Ship logs to centralised, tamper-evident storage (SIEM).",
            "Set up automated alerts on suspicious patterns.",
            "Never log sensitive data (passwords, tokens, full card numbers).",
        ],
    },
    "A10_SSRF": {
        "rank": 10, "severity": "High",
        "description": "Server-Side Request Forgery — server makes requests on attacker's behalf.",
        "examples": [
            "URL parameter fetches internal metadata: http://169.254.169.254/latest/meta-data/",
            "Webhook URL redirected to internal services.",
            "PDF generator fetching internal URLs.",
        ],
        "defense": [
            "Validate and sanitise all user-supplied URLs.",
            "Use an allowlist of permitted domains for outbound requests.",
            "Block requests to private IP ranges (10.x, 172.16.x, 192.168.x, 127.x).",
            "Disable HTTP redirects or validate redirect destinations.",
            "Use network-level controls — application servers shouldn't reach internal admin.",
        ],
    }
}


# ═══════════════════════════════════════════════════
#  SECTION 2 — PASSWORD SECURITY
# ═══════════════════════════════════════════════════

COMMON_PASSWORDS = {
    "password","123456","qwerty","abc123","letmein","monkey","master",
    "dragon","pass","test","admin","welcome","login","12345678","sunshine",
    "shadow","1234567890","princess","football","iloveyou","superman",
    "batman","trustno1","hello","charlie","donald","password1","qwerty123"
}

def check_password_strength(password: str) -> dict:
    """Evaluate password strength. Does NOT store the password."""
    score, issues, tips = 0, [], []

    if len(password) >= 16:   score += 3
    elif len(password) >= 12: score += 2
    elif len(password) >= 8:  score += 1
    else: issues.append("Too short — minimum 12 characters recommended (16+ ideal).")

    if re.search(r"[A-Z]",     password): score += 1
    else: tips.append("Add uppercase letters (A-Z).")
    if re.search(r"[a-z]",     password): score += 1
    else: tips.append("Add lowercase letters (a-z).")
    if re.search(r"\d",        password): score += 1
    else: tips.append("Add numbers (0-9).")
    if re.search(r"[!@#$%^&*()\-_=+\[\]{};:'\",.<>?/\\|`~]", password): score += 2
    else: tips.append("Add special characters (!@#$%...).")

    if password.lower() in COMMON_PASSWORDS:
        score = 0
        issues.append("This is a commonly known password — change immediately.")

    if re.search(r"(.)\1{2,}", password):
        score -= 1; tips.append("Avoid repeated characters (aaa, 111).")

    if re.search(r"(012|123|234|345|456|567|678|789|890|abc|bcd|cde|qwert|asdf)", password.lower()):
        score -= 1; tips.append("Avoid sequential patterns (123, abc, qwerty).")

    entropy = len(set(password)) * math.log2(max(len(set(password)),2)) * math.log2(max(len(password),2))

    strength = (
        "VERY WEAK"   if score <= 1 else
        "WEAK"        if score <= 2 else
        "FAIR"        if score <= 3 else
        "GOOD"        if score <= 4 else
        "STRONG"      if score <= 5 else
        "VERY STRONG"
    )
    return {
        "length":    len(password),
        "score":     f"{score}/8",
        "strength":  strength,
        "entropy_bits": round(entropy,1),
        "issues":    issues,
        "tips":      tips,
        "verdict":   "✓ Acceptable" if score >= 5 else "✗ Needs improvement",
        "recommendation": "Use a password manager to generate and store 20+ char random passwords."
    }

def generate_password_policy() -> dict:
    """Returns a recommended password policy."""
    return {
        "minimum_length":        16,
        "require_uppercase":     True,
        "require_lowercase":     True,
        "require_numbers":       True,
        "require_special":       True,
        "max_age_days":          90,
        "history":               "Prevent reuse of last 12 passwords.",
        "lockout_threshold":     5,
        "lockout_duration_min":  15,
        "mfa_required":          True,
        "breached_check":        "Check against HaveIBeenPwned API on creation.",
        "dictionary_check":      "Block common words, company name, username.",
    }


# ═══════════════════════════════════════════════════
#  SECTION 3 — HASH IDENTIFICATION & CRYPTOGRAPHY
# ═══════════════════════════════════════════════════

HASH_SIGNATURES = [
    (32,  r"^[a-f0-9]{32}$",   "MD5",    "BROKEN — collision attacks trivial. Never use for security."),
    (40,  r"^[a-f0-9]{40}$",   "SHA-1",  "DEPRECATED — SHA-1 collision demonstrated 2017."),
    (56,  r"^[a-f0-9]{56}$",   "SHA-224","Acceptable but prefer SHA-256."),
    (64,  r"^[a-f0-9]{64}$",   "SHA-256","RECOMMENDED — use for integrity, digital signatures."),
    (96,  r"^[a-f0-9]{96}$",   "SHA-384","SECURE — strong variant."),
    (128, r"^[a-f0-9]{128}$",  "SHA-512","RECOMMENDED — use where performance allows."),
    (128, r"^[a-f0-9]{128}$",  "SHA3-512","Modern SHA-3 variant."),
    (None,r"^\$2[aby]\$",       "bcrypt", "RECOMMENDED for passwords — adaptive cost."),
    (None,r"^\$argon2",         "Argon2", "BEST for passwords — PHC 2015 winner."),
    (None,r"^\$pbkdf2",         "PBKDF2", "Acceptable for passwords."),
    (None,r"^\$scrypt",         "scrypt", "Memory-hard — good for passwords."),
    (32,  r"^[a-f0-9]{32}$",   "NTLM",   "Windows password hash — MD4-based, BROKEN."),
    (None,r"^[a-zA-Z0-9+/]{43}=$","SHA-256 base64","SHA-256 in base64 encoding."),
]

def identify_hash(h: str) -> dict:
    """Identify a hash type and provide security status."""
    h = h.strip()
    matches = []
    for length, pattern, name, status in HASH_SIGNATURES:
        if re.match(pattern, h, re.IGNORECASE):
            matches.append({"algorithm": name, "status": status})
    if not matches:
        if len(h) in (32,40,56,64,96,128) and re.match(r"^[a-f0-9]+$",h,re.I):
            matches.append({"algorithm":"Unknown hex hash","status":f"Length {len(h)} chars."})
    return {
        "input_length": len(h),
        "matches":      matches if matches else [{"algorithm":"Unknown","status":"Not recognised."}]
    }

def hash_data(data: str, algorithm: str = "sha256") -> dict:
    """Hash a string using a specified algorithm."""
    algo = algorithm.lower().replace("-","")
    supported = {"md5","sha1","sha224","sha256","sha384","sha512",
                 "sha3256","sha3512","blake2b","blake2s"}
    if algo not in supported:
        return {"error": f"Unsupported: {algorithm}. Supported: {list(supported)}"}
    h = hashlib.new(algo, data.encode()).hexdigest()
    return {"algorithm": algorithm, "input": data[:50], "hash": h,
            "length_bits": len(h)*4}

CRYPTOGRAPHY_REFERENCE = {
    "Symmetric_Algorithms": {
        "AES_256_GCM":  "RECOMMENDED. Authenticated encryption. Industry standard.",
        "AES_256_CBC":  "Secure but no built-in auth. Pair with HMAC-SHA256.",
        "ChaCha20_Poly1305": "Fast on devices without AES hardware. Mobile-friendly.",
        "AES_128_GCM":  "Acceptable. Use 256-bit for long-term sensitivity.",
        "DES":          "BROKEN — 56-bit key, brute-forceable. Never use.",
        "3DES":         "DEPRECATED — SWEET32 attack. Phase out.",
        "RC4":          "BROKEN — statistical biases. Never use.",
        "Blowfish":     "LEGACY — susceptible to birthday attacks on 64-bit blocks.",
    },
    "Asymmetric_Algorithms": {
        "RSA_4096":     "Strong for long-term use. Slow. Use for key exchange/signing.",
        "RSA_2048":     "Minimum acceptable today. Prefer 3072+ for new systems.",
        "ECDSA_P256":   "Elliptic curve signing — compact keys, fast.",
        "Ed25519":      "RECOMMENDED — modern EdDSA. Fast, secure, simple.",
        "ECDH_P256":    "Key exchange — replace RSA encryption with this.",
        "X25519":       "RECOMMENDED — modern Diffie-Hellman key exchange.",
        "DSA":          "DEPRECATED — use ECDSA or Ed25519.",
        "ElGamal":      "LEGACY — use RSA-OAEP or ECDH instead.",
    },
    "Key_Derivation": {
        "Argon2id":     "BEST — memory-hard, time-hard, parallelism-hard.",
        "scrypt":       "Memory-hard — good resistance to GPU/ASIC attacks.",
        "bcrypt":       "RECOMMENDED — adaptive cost factor. Widely supported.",
        "PBKDF2_SHA256":"Acceptable — use with high iteration count (600,000+).",
        "MD5_crypt":    "BROKEN — avoid.",
    },
    "TLS_Best_Practice": {
        "version":           "Require TLS 1.2 minimum. Prefer TLS 1.3.",
        "disabled":          ["SSLv2","SSLv3","TLS 1.0","TLS 1.1"],
        "cipher_suites":     ["TLS_AES_256_GCM_SHA384 (TLS 1.3)",
                              "TLS_CHACHA20_POLY1305_SHA256 (TLS 1.3)",
                              "ECDHE-RSA-AES256-GCM-SHA384 (TLS 1.2)"],
        "certificate":       "RSA-2048+ or ECDSA P-256. Renew before expiry.",
        "hsts":              "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
        "pinning":           "Certificate pinning for mobile apps handling sensitive data.",
        "perfect_forward_secrecy": "Use ECDHE key exchange — session keys not derived from long-term keys.",
    }
}


# ═══════════════════════════════════════════════════
#  SECTION 4 — ENCODING DETECTION
# ═══════════════════════════════════════════════════

def detect_encoding(text: str) -> dict:
    """Detect and decode common encoding schemes."""
    text = text.strip()
    found = []

    # Base64
    try:
        padded  = text + "=" * (4 - len(text) % 4)
        decoded = base64.b64decode(padded, validate=True)
        printable = all(32 <= b < 127 or b in (9,10,13) for b in decoded)
        if printable:
            found.append({"type":"Base64",
                          "decoded":decoded.decode("utf-8","replace")[:300],
                          "info":"Used in JWTs, email attachments, data URIs."})
    except Exception:
        pass

    # Base64 URL-safe variant
    try:
        padded  = text.replace("-","+").replace("_","/") + "==" 
        decoded = base64.b64decode(padded)
        printable = all(32 <= b < 127 or b in (9,10,13) for b in decoded)
        if printable and len(decoded) > 2:
            found.append({"type":"Base64-URL",
                          "decoded":decoded.decode("utf-8","replace")[:300],
                          "info":"Used in JWTs and URL-safe contexts."})
    except Exception:
        pass

    # Hexadecimal
    clean_hex = text.replace(" ","").replace(":","").replace("-","")
    if re.match(r"^[0-9a-fA-F]+$", clean_hex) and len(clean_hex) % 2 == 0:
        try:
            decoded = bytes.fromhex(clean_hex).decode("utf-8","replace")
            found.append({"type":"Hexadecimal",
                          "decoded":decoded[:300],
                          "info":"Raw bytes as hex pairs. Used in hashes, packet dumps."})
        except Exception:
            pass

    # URL encoding
    if "%" in text:
        from urllib.parse import unquote
        decoded = unquote(text)
        if decoded != text:
            found.append({"type":"URL-encoded (Percent encoding)",
                          "decoded":decoded[:300],
                          "info":"HTTP query strings and path encoding."})

    # Binary
    binary_text = text.replace(" ","")
    if re.match(r"^[01]+$", binary_text) and len(binary_text) % 8 == 0:
        try:
            chars = [chr(int(binary_text[i:i+8],2)) for i in range(0,len(binary_text),8)]
            found.append({"type":"Binary (8-bit)",
                          "decoded":"".join(chars)[:300],
                          "info":"Binary representation of ASCII characters."})
        except Exception:
            pass

    # HTML entities
    if "&" in text and ";" in text:
        import html
        decoded = html.unescape(text)
        if decoded != text:
            found.append({"type":"HTML entities",
                          "decoded":decoded[:300],
                          "info":"HTML special character encoding (&amp; &lt; &gt;)."})

    # ROT13
    if re.match(r"^[a-zA-Z\s]+$", text):
        decoded = text.translate(str.maketrans(
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
            "NOPQRSTUVWXYZABCDEFGHIJKLMnopqrstuvwxyzabcdefghijklm"))
        if decoded != text:
            found.append({"type":"ROT13",
                          "decoded":decoded[:300],
                          "info":"Simple Caesar cipher — NOT secure. Encoding only."})

    # Morse code detection
    if re.match(r"^[\.\-\s/]+$", text):
        MORSE = {".-":"A","-...":"B","-.-.":"C","-..":"D",".":"E","..-.":"F",
                 "--.":"G","....":"H","..":"I",".---":"J","-.-":"K",".-..":"L",
                 "--":"M","-.":"N","---":"O",".--.":"P","--.-":"Q",".-.":"R",
                 "...":"S","-":"T","..-":"U","...-":"V",".--":"W","-..-":"X",
                 "-.--":"Y","--..":"Z","-----":"0",".----":"1","..---":"2",
                 "...--":"3","....-":"4",".....":"5","-....":"6","--...":"7",
                 "---..":"8","----.":"9"}
        words   = text.strip().split(" / ")
        decoded = " ".join("".join(MORSE.get(c,"?") for c in w.split()) for w in words)
        found.append({"type":"Morse Code","decoded":decoded,"info":"Dots and dashes encoding."})

    return {
        "input_length": len(text),
        "input_preview": text[:50],
        "encodings_found": found if found else [{"type":"Plain text or unknown encoding"}]
    }


# ═══════════════════════════════════════════════════
#  SECTION 5 — CVE LOOKUP (NIST NVD)
# ═══════════════════════════════════════════════════

def lookup_cve(cve_id: str) -> dict:
    """Look up a CVE from the official NIST NVD public API."""
    if not REQUESTS_OK:
        return {"error": "requests not installed. Run: pip install requests"}
    cve_id = cve_id.strip().upper()
    if not re.match(r"CVE-\d{4}-\d+", cve_id):
        return {"error": "Invalid format. Expected: CVE-YYYY-NNNNN"}
    url = f"https://services.nvd.nist.gov/rest/json/cves/2.0?cveId={cve_id}"
    try:
        r    = requests.get(url, headers={"User-Agent":"DefensiveAI/2.0"}, timeout=8)
        r.raise_for_status()
        data = r.json()
        if not data.get("vulnerabilities"):
            return {"error": f"{cve_id} not found in NVD."}
        vuln  = data["vulnerabilities"][0]["cve"]
        desc  = next((d["value"] for d in vuln["descriptions"] if d["lang"]=="en"),"N/A")
        metrics= vuln.get("metrics",{})
        cvss_v3= metrics.get("cvssMetricV31",[{}])[0].get("cvssData",{})
        cvss_v2= metrics.get("cvssMetricV2",[{}])[0].get("cvssData",{})
        refs   = [r["url"] for r in vuln.get("references",[])[:5]]
        cwes   = [w["description"][0]["value"]
                  for w in vuln.get("weaknesses",[]) if w.get("description")]
        return {
            "id":            cve_id,
            "description":   desc[:600],
            "cvss_v3_score": cvss_v3.get("baseScore","N/A"),
            "cvss_v3_vector":cvss_v3.get("vectorString",""),
            "cvss_v3_severity":cvss_v3.get("baseSeverity",""),
            "cvss_v2_score": cvss_v2.get("baseScore","N/A"),
            "published":     vuln.get("published","")[:10],
            "modified":      vuln.get("lastModified","")[:10],
            "weaknesses":    cwes[:3],
            "references":    refs,
            "nvd_url":       f"https://nvd.nist.gov/vuln/detail/{cve_id}",
            "source":        "NIST NVD"
        }
    except Exception as e:
        return {"error": str(e)}

def latest_critical_cves(limit: int = 5) -> list:
    """Fetch latest CRITICAL CVEs from NIST NVD."""
    if not REQUESTS_OK: return [{"error":"requests not installed."}]
    url = (f"https://services.nvd.nist.gov/rest/json/cves/2.0"
           f"?cvssV3Severity=CRITICAL&resultsPerPage={limit}")
    try:
        r    = requests.get(url, headers={"User-Agent":"DefensiveAI/2.0"}, timeout=8)
        data = r.json()
        results=[]
        for item in data.get("vulnerabilities",[]):
            cve  = item["cve"]
            desc = next((d["value"] for d in cve["descriptions"] if d["lang"]=="en"),"")
            score= (cve.get("metrics",{}).get("cvssMetricV31",[{}])[0]
                       .get("cvssData",{}).get("baseScore","?"))
            results.append({
                "id":        cve["id"],
                "score":     score,
                "summary":   desc[:200],
                "published": cve.get("published","")[:10],
            })
        return results
    except Exception as e:
        return [{"error":str(e)}]


# ═══════════════════════════════════════════════════
#  SECTION 6 — SSL / TLS CERTIFICATE CHECK
# ═══════════════════════════════════════════════════

def check_ssl(hostname: str, port: int = 443) -> dict:
    """Inspect the SSL/TLS certificate of a public hostname."""
    hostname = re.sub(r"https?://","",hostname).split("/")[0]
    try:
        ctx  = ssl.create_default_context()
        conn = ctx.wrap_socket(socket.socket(), server_hostname=hostname)
        conn.settimeout(6)
        conn.connect((hostname, port))
        cert     = conn.getpeercert()
        tls_ver  = conn.version()
        cipher   = conn.cipher()
        conn.close()

        expiry = datetime.datetime.strptime(cert["notAfter"],"%b %d %H:%M:%S %Y %Z")
        issued = datetime.datetime.strptime(cert["notBefore"],"%b %d %H:%M:%S %Y %Z")
        days_left = (expiry - datetime.datetime.utcnow()).days

        san = [v for t,v in cert.get("subjectAltName",[]) if t=="DNS"]

        return {
            "hostname":       hostname,
            "subject":        dict(x[0] for x in cert.get("subject",[])),
            "issuer":         dict(x[0] for x in cert.get("issuer",[])),
            "issued":         str(issued.date()),
            "expires":        str(expiry.date()),
            "days_remaining": days_left,
            "status":         ("✓ Valid" if days_left > 30 else
                               "⚠ Expiring soon!" if days_left > 0 else "✗ EXPIRED"),
            "tls_version":    tls_ver,
            "cipher_suite":   cipher[0] if cipher else "Unknown",
            "san_domains":    san[:10],
            "is_wildcard":    any("*" in s for s in san),
            "serial":         cert.get("serialNumber",""),
        }
    except ssl.SSLCertVerificationError as e:
        return {"hostname":hostname, "status":"✗ INVALID CERT", "error":str(e)}
    except ssl.SSLError as e:
        return {"hostname":hostname, "status":"✗ SSL ERROR", "error":str(e)}
    except Exception as e:
        return {"hostname":hostname, "error":str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 7 — SECURITY HEADERS
# ═══════════════════════════════════════════════════

SECURITY_HEADERS = {
    "Content-Security-Policy": {
        "purpose":   "Prevent XSS by specifying allowed content sources.",
        "example":   "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{random}'",
        "priority":  "Critical"
    },
    "Strict-Transport-Security": {
        "purpose":   "Force HTTPS — prevent protocol downgrade attacks.",
        "example":   "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
        "priority":  "Critical"
    },
    "X-Frame-Options": {
        "purpose":   "Prevent clickjacking via iframe embedding.",
        "example":   "X-Frame-Options: DENY",
        "priority":  "High",
        "note":      "CSP frame-ancestors is the modern replacement."
    },
    "X-Content-Type-Options": {
        "purpose":   "Prevent MIME-type sniffing.",
        "example":   "X-Content-Type-Options: nosniff",
        "priority":  "High"
    },
    "Referrer-Policy": {
        "purpose":   "Control referrer information in requests.",
        "example":   "Referrer-Policy: strict-origin-when-cross-origin",
        "priority":  "Medium"
    },
    "Permissions-Policy": {
        "purpose":   "Restrict browser features (camera, mic, location).",
        "example":   "Permissions-Policy: geolocation=(), microphone=(), camera=()",
        "priority":  "Medium"
    },
    "X-XSS-Protection": {
        "purpose":   "Legacy XSS filter (modern browsers ignore — use CSP instead).",
        "example":   "X-XSS-Protection: 1; mode=block",
        "priority":  "Low"
    },
    "Cache-Control": {
        "purpose":   "Prevent caching of sensitive pages.",
        "example":   "Cache-Control: no-store, no-cache, must-revalidate",
        "priority":  "High for sensitive pages"
    },
    "Cross-Origin-Opener-Policy": {
        "purpose":   "Isolate browsing context — prevents cross-origin attacks.",
        "example":   "Cross-Origin-Opener-Policy: same-origin",
        "priority":  "Medium"
    },
    "Cross-Origin-Resource-Policy": {
        "purpose":   "Prevent other origins from loading your resources.",
        "example":   "Cross-Origin-Resource-Policy: same-origin",
        "priority":  "Medium"
    },
}

def check_security_headers(hostname: str) -> dict:
    """Check which security headers a site is using."""
    if not REQUESTS_OK: return {"error":"requests not installed."}
    hostname = re.sub(r"https?://","",hostname).split("/")[0]
    try:
        r = requests.get(f"https://{hostname}", timeout=8,
                         headers={"User-Agent":"DefensiveAI/2.0"})
        headers = {k.lower():v for k,v in r.headers.items()}
        results = {}
        for header, info in SECURITY_HEADERS.items():
            key     = header.lower()
            present = key in headers
            results[header] = {
                "present":  present,
                "value":    headers.get(key,"MISSING"),
                "priority": info["priority"],
                "purpose":  info["purpose"],
            }
        score = sum(1 for v in results.values() if v["present"])
        return {
            "hostname":      hostname,
            "headers_found": score,
            "headers_total": len(SECURITY_HEADERS),
            "score_pct":     round(score/len(SECURITY_HEADERS)*100,1),
            "grade":         "A" if score>=8 else "B" if score>=6 else "C" if score>=4 else "D",
            "details":       results
        }
    except Exception as e:
        return {"error":str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 8 — THREAT MODELING (STRIDE)
# ═══════════════════════════════════════════════════

STRIDE = {
    "Spoofing": {
        "description": "Impersonating another user, process, or system.",
        "examples":    ["Fake login page","ARP spoofing","Email spoofing"],
        "controls":    ["Authentication (MFA)","Digital signatures","SPF/DKIM/DMARC"]
    },
    "Tampering": {
        "description": "Modifying data or code without authorisation.",
        "examples":    ["SQL injection","Man-in-the-middle","Config file modification"],
        "controls":    ["Integrity checks (HMAC)","Input validation","Code signing","HTTPS"]
    },
    "Repudiation": {
        "description": "Denying having performed an action.",
        "examples":    ["Deleting logs","Denying a transaction"],
        "controls":    ["Audit logging","Digital signatures","Non-repudiation mechanisms"]
    },
    "Information_Disclosure": {
        "description": "Exposing information to unauthorised parties.",
        "examples":    ["Verbose error messages","Unencrypted storage","Overly broad API responses"],
        "controls":    ["Encryption","Access control","Data minimisation","Error handling"]
    },
    "Denial_of_Service": {
        "description": "Making a service unavailable.",
        "examples":    ["SYN flood","Resource exhaustion","Amplification attacks"],
        "controls":    ["Rate limiting","CDN/DDoS protection","Resource quotas","Auto-scaling"]
    },
    "Elevation_of_Privilege": {
        "description": "Gaining capabilities beyond what is authorised.",
        "examples":    ["Privilege escalation vulnerabilities","Sudo misconfig","SUID binaries"],
        "controls":    ["Least privilege","Regular permission audits","OS hardening"]
    }
}

def threat_model_checklist(component: str = "") -> dict:
    """Generate a threat modeling checklist using STRIDE."""
    return {
        "component":   component or "Your system",
        "methodology": "STRIDE",
        "threats":     {k:{"description":v["description"],"top_control":v["controls"][0]}
                        for k,v in STRIDE.items()},
        "process": [
            "1. Draw a data flow diagram (DFD) of your system.",
            "2. Identify trust boundaries.",
            "3. Apply STRIDE to each element and data flow.",
            "4. Rate each threat by likelihood × impact.",
            "5. Define mitigations for high-priority threats.",
            "6. Verify mitigations are implemented.",
            "7. Repeat for every significant feature change.",
        ]
    }


# ═══════════════════════════════════════════════════
#  SECTION 9 — NETWORK SECURITY CONCEPTS
# ═══════════════════════════════════════════════════

NETWORK_SECURITY = {
    "Firewall_Types": {
        "Packet_Filter":   "Inspects headers only — IP, port, protocol. Fast but limited.",
        "Stateful":        "Tracks TCP connection state. Blocks out-of-state packets.",
        "Application_Layer":"Deep packet inspection — understands HTTP, DNS, SMTP.",
        "NGFW":            "Next-Gen: IPS + SSL inspection + app awareness + identity.",
        "WAF":             "Web Application Firewall — protects HTTP/S at Layer 7.",
    },
    "Common_Ports": {
        "21":"FTP (unencrypted — use SFTP/FTPS)",
        "22":"SSH (encrypted remote shell)",
        "23":"Telnet (NEVER use — plaintext)",
        "25":"SMTP (email relay)",
        "53":"DNS",
        "80":"HTTP (redirect to HTTPS)",
        "110":"POP3 email",
        "143":"IMAP email",
        "443":"HTTPS",
        "465":"SMTPS",
        "587":"SMTP submission (TLS)",
        "993":"IMAPS",
        "995":"POP3S",
        "1433":"SQL Server",
        "3306":"MySQL",
        "3389":"RDP (restrict access carefully)",
        "5432":"PostgreSQL",
        "5900":"VNC (encrypt if used)",
        "6379":"Redis (never expose publicly)",
        "8080":"HTTP alternate",
        "27017":"MongoDB (never expose publicly)",
    },
    "Protocols_Security_Summary": {
        "HTTP":  "Plaintext. Never transmit sensitive data. Always redirect to HTTPS.",
        "HTTPS": "HTTP over TLS. Required for everything.",
        "FTP":   "Plaintext. Use SFTP (SSH) or FTPS instead.",
        "SSH":   "Encrypted. Use key-based auth. Disable root login. Change default port.",
        "DNS":   "Can be hijacked. Use DNSSEC, DoH, or DoT.",
        "SMTP":  "Configure SPF, DKIM, DMARC to prevent spoofing.",
        "SNMP":  "v1/v2 use community strings — weak. Use SNMPv3 with auth+encryption.",
        "RDP":   "High-risk if exposed. Use NLA, restrict IP, use VPN.",
        "ICMP":  "Needed for diagnostics. Block external ICMP echo on sensitive hosts.",
    },
    "VPN_Comparison": {
        "IPSec":     "Network-layer tunnel. Site-to-site. Complex config.",
        "OpenVPN":   "SSL-based. Flexible. Good for remote access.",
        "WireGuard": "Modern, minimal, very fast. Recommended for new deployments.",
        "SSL_VPN":   "Browser-based. User-friendly. Good for remote workers.",
    }
}


# ═══════════════════════════════════════════════════
#  SECTION 10 — INCIDENT RESPONSE
# ═══════════════════════════════════════════════════

INCIDENT_RESPONSE = {
    "Phases": {
        "1_Preparation":    "Policies, playbooks, tools, training. Before any incident.",
        "2_Identification": "Detect + confirm incident. Define scope and severity.",
        "3_Containment":    "Short-term: isolate. Long-term: stable business operations.",
        "4_Eradication":    "Remove root cause. Patch vulnerabilities. Clean systems.",
        "5_Recovery":       "Restore safely. Monitor closely. Verify clean operation.",
        "6_Lessons_Learned":"Post-incident review. Update defenses. Document timeline."
    },
    "Severity_Classification": {
        "P1_Critical": "Active breach, data exfiltration, ransomware. Immediate response.",
        "P2_High":     "Confirmed compromise, service degradation. < 1 hour response.",
        "P3_Medium":   "Suspicious activity, potential threat. < 4 hour response.",
        "P4_Low":      "Policy violation, minor anomaly. < 24 hour response.",
    },
    "First_24_Hours": [
        "Activate incident response team.",
        "Isolate compromised systems — disconnect from network.",
        "Preserve volatile evidence first: RAM dump, running processes, network connections.",
        "Take forensic images before making any changes.",
        "Document everything with timestamps.",
        "Notify legal, compliance, and senior management.",
        "Identify the initial access vector.",
        "Rotate all potentially compromised credentials.",
        "Check for persistence mechanisms — scheduled tasks, new accounts, startup entries.",
        "Determine blast radius — what else might be affected.",
    ],
    "Ransomware_Response": [
        "Immediately isolate affected systems — disconnect network.",
        "DO NOT pay the ransom (no guarantee of decryption, funds criminals).",
        "Identify the ransomware family — check ID Ransomware (nomoreransom.org).",
        "Check nomoreransom.org for free decryption tools.",
        "Restore from clean, tested backups.",
        "Identify how ransomware entered (phishing, RDP, vulnerability).",
        "Report to law enforcement (FBI, NCSC).",
        "Notify affected parties per breach notification laws.",
    ],
    "Key_Forensic_Artifacts": {
        "Windows": ["Event Logs (Security, System, Application)",
                    "Prefetch files (recently executed programs)",
                    "Registry (Run keys, UserAssist, BAM)",
                    "MFT (Master File Table — all file metadata)",
                    "LNK files and Jump Lists (recently accessed)"],
        "Linux":   ["auth.log / secure (authentication events)",
                    "syslog / journald (system messages)",
                    "bash_history (executed commands)",
                    "cron jobs (persistence mechanism)",
                    "/proc/ (live process information)",
                    "last / wtmp (login history)"],
    }
}

COMPLIANCE_FRAMEWORKS = {
    "ISO_27001":   "International ISMS standard. Plan-Do-Check-Act cycle.",
    "SOC_2":       "Service org controls. Trust Service Criteria. Common for SaaS.",
    "PCI_DSS_v4":  "12 requirements for payment card data protection.",
    "NIST_CSF_2":  "6 functions: Govern, Identify, Protect, Detect, Respond, Recover.",
    "NIST_800-53": "Security controls catalogue for US federal systems.",
    "CIS_Controls":"18 prioritised controls. Three implementation groups.",
    "GDPR":        "EU data protection. Consent, minimisation, right to erasure.",
    "HIPAA":       "US healthcare data protection. PHI security rules.",
    "CCPA":        "California consumer privacy. Right to know, delete, opt-out.",
    "DORA":        "EU Digital Operational Resilience Act. Financial sector.",
    "NIS2":        "EU Network and Information Security Directive 2. Critical infrastructure.",
}

SECURITY_TOOLS_REFERENCE = {
    "Vulnerability_Scanning": {
        "Nessus":   "Comprehensive vuln scanner. Commercial.",
        "OpenVAS":  "Open source vuln scanner.",
        "Nikto":    "Web server scanner. Open source.",
        "OWASP_ZAP":"Web app scanner. Free.",
        "Nuclei":   "Fast template-based scanner. Open source.",
    },
    "SIEM_Platforms": {
        "Splunk":           "Industry leader. Powerful search. Commercial.",
        "Microsoft_Sentinel":"Cloud-native SIEM. Azure.",
        "IBM_QRadar":       "Enterprise SIEM. Commercial.",
        "Wazuh":            "Open source SIEM/XDR.",
        "Elastic_SIEM":     "ELK-based. Open source + commercial.",
    },
    "EDR_Platforms": {
        "CrowdStrike_Falcon": "Market leader EDR.",
        "SentinelOne":        "AI-powered EDR.",
        "Microsoft_Defender": "Built into Windows. Good baseline.",
        "Carbon_Black":       "VMware EDR.",
    },
    "Network_Monitoring": {
        "Wireshark": "Packet capture and analysis. Open source.",
        "Zeek":      "Network security monitor. Open source.",
        "Suricata":  "IDS/IPS engine. Open source.",
        "Snort":     "Classic IDS/IPS. Open source.",
        "ntopng":    "Network traffic monitoring.",
    },
    "Password_Managers": {
        "Bitwarden":   "Open source. Recommended for individuals and teams.",
        "1Password":   "Enterprise-grade. Teams and business features.",
        "KeePassXC":   "Offline, open source. Full control of vault.",
        "Dashlane":    "Consumer-friendly.",
    }
}


# ═══════════════════════════════════════════════════
#  MAIN RUN FUNCTION
# ═══════════════════════════════════════════════════

def run(query: str) -> str:
    q = query.lower()

    if "owasp" in q:
        for key, data in OWASP_TOP_10.items():
            terms = key.lower().replace("_"," ") + " " + data["description"].lower()
            if any(word in terms for word in q.split() if len(word)>3):
                return (f"[OWASP {data['rank']}: {key.replace('_',' ')}]\n"
                        f"Severity: {data['severity']}\n"
                        f"{data['description']}\n\n"
                        f"Defense:\n" + "\n".join(f"  • {d}" for d in data["defense"][:5]))
        return ("OWASP Top 10 categories:\n" +
                "\n".join(f"  {v['rank']}. {k.replace('_',' ')} [{v['severity']}]"
                          for k,v in OWASP_TOP_10.items()))

    if "password" in q and ("check" in q or "strength" in q or "strong" in q or "analyse" in q):
        m = re.search(r"['\"](.+?)['\"]", query)
        if m:
            r = check_password_strength(m.group(1))
            return (f"Strength:  {r['strength']} ({r['score']})\n"
                    f"Length:    {r['length']} chars\n"
                    f"Entropy:   ~{r['entropy_bits']} bits\n"
                    f"Issues:    {r['issues'] or 'None'}\n"
                    f"Tips:      {r['tips'] or 'None'}\n"
                    f"Verdict:   {r['verdict']}\n"
                    f"Note:      {r['recommendation']}")
        return "Wrap password in quotes: check password strength \"MyP@ss123\""

    if "password policy" in q:
        return json.dumps(generate_password_policy(), indent=2)

    if "hash" in q and ("identify" in q or "what" in q or "is this" in q):
        m = re.search(r"['\"](.+?)['\"]", query)
        if m:
            return json.dumps(identify_hash(m.group(1)), indent=2)
        for word in query.split():
            if len(word) >= 32 and re.match(r"^[a-f0-9$./]+$", word, re.I):
                return json.dumps(identify_hash(word), indent=2)
        return "Provide a hash in quotes: identify hash '5f4dcc3b5aa765d61d8327deb882cf99'"

    if "hash" in q and ("create" in q or "generate" in q or "compute" in q):
        m = re.search(r"['\"](.+?)['\"]", query)
        if m:
            algo = "sha256"
            for a in ["sha512","sha256","sha1","md5","blake2b"]:
                if a in q: algo=a; break
            return json.dumps(hash_data(m.group(1), algo), indent=2)

    if "encode" in q or "decode" in q or "base64" in q or "binary" in q or "hex " in q:
        m = re.search(r"['\"](.+?)['\"]", query)
        if m:
            result = detect_encoding(m.group(1))
            lines  = [f"Input: {result['input_preview']}"]
            for enc in result["encodings_found"]:
                lines.append(f"\nType:    {enc['type']}")
                if "decoded" in enc:
                    lines.append(f"Decoded: {enc['decoded'][:150]}")
                if "info" in enc:
                    lines.append(f"Info:    {enc['info']}")
            return "\n".join(lines)
        return "Wrap the string in quotes: decode 'aGVsbG8gd29ybGQ='"

    if re.search(r"cve-\d{4}-\d+", q):
        cve_id = re.search(r"CVE-\d{4}-\d+", query, re.IGNORECASE).group()
        return json.dumps(lookup_cve(cve_id), indent=2)

    if "latest cve" in q or "recent cve" in q or "critical cve" in q:
        cves = latest_critical_cves(5)
        return ("Latest Critical CVEs (NIST NVD):\n" +
                "\n".join(f"  {c.get('id','?')} [CVSS {c.get('score','?')}] "
                          f"{c.get('summary','')[:80]}..."
                          for c in cves if "error" not in c))

    if ("ssl" in q or "tls" in q or "certificate" in q) and ("check" in q or "inspect" in q or "verify" in q):
        domain = re.search(r"[\w][\w.-]+\.[a-z]{2,}", query)
        if domain: return json.dumps(check_ssl(domain.group()), indent=2)
        return "Provide a domain: check ssl github.com"

    if "security header" in q:
        domain = re.search(r"[\w][\w.-]+\.[a-z]{2,}", query)
        if domain:
            result = check_security_headers(domain.group())
            if "grade" in result:
                return (f"Security headers for {result['hostname']}\n"
                        f"Grade: {result['grade']}  Score: {result['score_pct']}%\n"
                        f"Present: {result['headers_found']}/{result['headers_total']}")
        return "\n".join(f"  {h}: {d['purpose']}"
                         for h,d in SECURITY_HEADERS.items())

    if "cryptography" in q or "encryption" in q or "algorithm" in q:
        if "symmetric" in q:
            return json.dumps(CRYPTOGRAPHY_REFERENCE["Symmetric_Algorithms"], indent=2)
        if "asymmetric" in q or "public key" in q:
            return json.dumps(CRYPTOGRAPHY_REFERENCE["Asymmetric_Algorithms"], indent=2)
        if "password" in q or "kdf" in q:
            return json.dumps(CRYPTOGRAPHY_REFERENCE["Key_Derivation"], indent=2)
        return json.dumps(CRYPTOGRAPHY_REFERENCE["TLS_Best_Practice"], indent=2)

    if "threat model" in q or "stride" in q:
        return json.dumps(threat_model_checklist(), indent=2)

    if "incident response" in q or "ir plan" in q:
        return (f"Incident Response Phases:\n" +
                "\n".join(f"  {k}: {v}" for k,v in INCIDENT_RESPONSE["Phases"].items()))

    if "ransomware" in q:
        return "\n".join(f"  {i+1}. {s}" for i,s in enumerate(INCIDENT_RESPONSE["Ransomware_Response"]))

    if "compliance" in q or "framework" in q:
        return json.dumps(COMPLIANCE_FRAMEWORKS, indent=2)

    if "network security" in q or "firewall" in q or "port" in q:
        if "port" in q:
            return "\n".join(f"  {k}: {v}" for k,v in NETWORK_SECURITY["Common_Ports"].items())
        return json.dumps(NETWORK_SECURITY["Firewall_Types"], indent=2)

    if "tool" in q or "scanner" in q or "siem" in q or "edr" in q:
        return json.dumps(SECURITY_TOOLS_REFERENCE, indent=2)

    return ("Cybersecurity defense skill ready. Try:\n"
            "  • 'owasp injection'\n"
            "  • 'owasp top 10'\n"
            "  • 'check password strength \"YourP@ss!\"'\n"
            "  • 'identify hash \"5f4dcc3b5aa765d61d8327deb882cf99\"'\n"
            "  • 'decode \"aGVsbG8gd29ybGQ=\"'\n"
            "  • 'lookup CVE-2021-44228'\n"
            "  • 'latest critical CVEs'\n"
            "  • 'check ssl github.com'\n"
            "  • 'check security headers example.com'\n"
            "  • 'symmetric encryption algorithms'\n"
            "  • 'threat modeling STRIDE'\n"
            "  • 'incident response phases'\n"
            "  • 'ransomware response'\n"
            "  • 'compliance frameworks'\n"
            "  • 'common network ports'\n"
            "  • 'security tools'")


if __name__ == "__main__":
    print("=== Password Check ===")
    r = check_password_strength("P@ssw0rdSecure2024!")
    print(f"  {r['strength']} — {r['verdict']}")

    print("\n=== Hash Identify ===")
    print(json.dumps(identify_hash("5f4dcc3b5aa765d61d8327deb882cf99"), indent=2))

    print("\n=== Encode Detect ===")
    result = detect_encoding("aGVsbG8gd29ybGQ=")
    for enc in result["encodings_found"]:
        print(f"  {enc['type']}: {enc.get('decoded','')[:50]}")

    print("\n=== SSL Check ===")
    print(json.dumps(check_ssl("github.com"), indent=2))

    print("\n=== Latest CVEs ===")
    for cve in latest_critical_cves(3):
        if "error" not in cve:
            print(f"  {cve['id']} [CVSS {cve['score']}]: {cve['summary'][:60]}...")
