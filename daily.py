#!/usr/bin/env python3
"""lumeread download site maintenance script."""
import sys, os, subprocess, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def main():
    print("[lumeread] Static download site is active.")
    wrangler = shutil.which("wrangler")
    if wrangler and (ROOT / "site" / "index.html").exists():
        print("[lumeread] Deploying site to Cloudflare Pages...")
        env = dict(os.environ)
        cf_env = Path.home() / ".config" / "cf.env"
        if cf_env.exists():
            for line in cf_env.read_text(encoding="utf-8").splitlines():
                if "=" in line and not line.startswith("#"):
                    k, v = line.split("=", 1)
                    env[k.strip()] = v.strip().strip('"').strip("'")
        cmd = [wrangler, "pages", "deploy", "site", "--project-name=vps-deals-promo-radar", "--branch=production", "--commit-dirty=true"]
        res = subprocess.run(cmd, cwd=ROOT, env=env)
        print(f"[lumeread] Deploy finished with exit code {res.returncode}")

if __name__ == "__main__":
    main()
