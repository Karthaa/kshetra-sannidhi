#!/usr/bin/env python3
"""Post a SQL file to the temporary, hash-pinned deploy inbox on STAGING.

The inbox only stores text. Nothing runs until a project owner executes
`select public._deploy_apply('<label>', '<sha256>')` in the Supabase SQL editor,
and that call refuses any text whose hash differs from the one printed here.
"""
import hashlib, json, os, sys, urllib.request

STAGING_URL = os.environ.get("KS_STAGING_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
KEY = os.environ.get("KS_STAGING_PUBLISHABLE_KEY") or os.environ.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
if not STAGING_URL or not KEY:
    sys.exit("Set KS_STAGING_URL and KS_STAGING_PUBLISHABLE_KEY (the staging project's URL and publishable key).")
if KEY.startswith("sb_secret_") or "service_role" in KEY:
    sys.exit("Refusing to run with a secret key. This script only needs the publishable key.")

def main() -> None:
    label, path = sys.argv[1], sys.argv[2]
    sql = open(path, encoding="utf-8").read()
    sha = hashlib.sha256(sql.encode("utf-8")).hexdigest()
    req = urllib.request.Request(
        f"{STAGING_URL}/rest/v1/_deploy_inbox",
        data=json.dumps({"label": label, "sql_text": sql}).encode("utf-8"),
        headers={"apikey": KEY, "Content-Type": "application/json", "Prefer": "return=minimal"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        print(f"{label}: HTTP {resp.status}, {len(sql)} chars")
    print(f"select public._deploy_apply('{label}', '{sha}');")

if __name__ == "__main__":
    main()
