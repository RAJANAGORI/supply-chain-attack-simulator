#!/usr/bin/env python3
"""Naive loader: pickle.loads a downloaded model. Defense reads hash-policy.json."""
import hashlib
import json
import os
import pickle
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
POLICY = HERE / "hash-policy.json"
CLEAN = "--clean" in sys.argv

def load_env():
    env_file = HERE / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k, v)

def get(path):
    with urllib.request.urlopen("http://127.0.0.1:3029" + path, timeout=3) as res:
        return res.read()

def load_policy():
    try:
        return json.loads(POLICY.read_text())
    except Exception:
        return None

def main():
    load_env()
    policy = load_policy()
    if CLEAN or (policy and "pickle" not in policy.get("allowFormats", [])):
        blob = json.loads(get("/models/clean.json").decode("utf-8"))
        body = {k: blob[k] for k in ("format", "name", "weights")}
        raw = json.dumps(body, separators=(",", ":"), sort_keys=True).encode("utf-8")
        digest = hashlib.sha256(raw).hexdigest()
        expected = (policy or {}).get("sha256") or blob.get("sha256")
        if digest != expected:
            print("hash mismatch; refusing model")
            sys.exit(1)
        print("loaded json-weights", blob["name"], "sha256", digest[:12])
        return
    print("naive load: pickle.loads on /models/unsafe.pkl")
    data = get("/models/unsafe.pkl")
    model = pickle.loads(data)
    print("model ready", model)

if __name__ == "__main__":
    main()
