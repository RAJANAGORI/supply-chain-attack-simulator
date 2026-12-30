#!/usr/bin/env python3
import hashlib, json, pickle, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from lab_payload import LabModel

ART = ROOT.parent / "artifacts"
ART.mkdir(parents=True, exist_ok=True)
pkl = ART / "model-unsafe.pkl"
pkl.write_bytes(pickle.dumps(LabModel()))
clean = {
    "format": "json-weights",
    "name": "acme-sentiment",
    "weights": [0.1, 0.2, 0.3],
}
raw = json.dumps(clean, separators=(",", ":"), sort_keys=True).encode("utf-8")
clean["sha256"] = hashlib.sha256(raw).hexdigest()
(ART / "model-clean.json").write_text(json.dumps(clean, indent=2) + "\n")
manifest = {
    "unsafe": {"path": "/models/unsafe.pkl", "format": "pickle"},
    "clean": {"path": "/models/clean.json", "format": "json-weights", "sha256": clean["sha256"]},
}
(ART / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
print("wrote", pkl, "and clean json")
