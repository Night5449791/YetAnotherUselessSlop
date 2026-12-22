#!/usr/bin/env python3
"""Add wildcard webhooks and fix Discord webhook URLs missing /github.

Uses the GitHub CLI (gh) for auth and API requests.
Pass --webhook-url or set WEBHOOK_URL when repos without webhooks need one.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from typing import Any
from urllib.parse import urlparse, urlsplit


def run_gh(args: list[str], input_data: str | None = None) -> str:
    proc = subprocess.run(
        ["gh", *args],
        input=input_data,
        text=True,
        capture_output=True,
    )
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout).strip()
        raise RuntimeError(detail or f"gh exited with status {proc.returncode}")
    return proc.stdout


def list_repos(owners: list[str]) -> list[dict[str, Any]]:
    repos: list[dict[str, Any]] = []
    seen: set[str] = set()
    for owner in owners or [None]:
        cmd = ["repo", "list"]
        if owner:
            cmd.append(owner)
        cmd += [
            "--limit",
            "1000",
            "--json",
            "nameWithOwner,isArchived,viewerPermission",
        ]
        for repo in json.loads(run_gh(cmd) or "[]"):
            name = repo.get("nameWithOwner")
            if name and name not in seen:
                seen.add(name)
                repos.append(repo)
    return repos


def list_hooks(repo: str) -> list[dict[str, Any]]:
    output = run_gh(["api", "--paginate", "--slurp", f"repos/{repo}/hooks?per_page=100"])
    pages = json.loads(output or "[]")
    if isinstance(pages, dict):
        pages = [pages]
    hooks: list[dict[str, Any]] = []
    for page in pages:
        if isinstance(page, list):
            hooks.extend(page)
    return hooks


def is_discord_webhook(url: str) -> bool:
    parsed = urlsplit(url)
    host = (parsed.hostname or "").lower()
    if not (
        host == "discord.com"
        or host.endswith(".discord.com")
        or host == "discordapp.com"
        or host.endswith(".discordapp.com")
    ):
        return False
    return bool(re.search(r"^/api/(?:v\d+/)?webhooks/", parsed.path))


def has_github_suffix(url: str) -> bool:
    return urlsplit(url).path.rstrip("/").endswith("/github")


def add_github_suffix(url: str) -> str:
    parsed = urlsplit(url)
    return parsed._replace(path=parsed.path.rstrip("/") + "/github").geturl()


def create_webhook(repo: str, webhookUrl: str) -> dict[str, Any]:
    payload = {
        "name": "web",
        "active": True,
        "events": ["*"],  # "Send me everything"
        "config": {
            "url": webhookUrl,
            "content_type": "json",
            "insecure_ssl": "0",
        },
    }
    output = run_gh(
        ["api", "--method", "POST", f"repos/{repo}/hooks", "--input", "-"],
        input_data=json.dumps(payload),
    )
    return json.loads(output or "{}")


def fix_discord_webhook(repo: str, hook: dict[str, Any]) -> dict[str, Any]:
    cfg = hook.get("config") or {}
    payload = {
        "config": {
            "url": add_github_suffix(cfg.get("url", "")),
            "content_type": cfg.get("content_type", "json"),
            "insecure_ssl": cfg.get("insecure_ssl", "0"),
        }
    }
    output = run_gh(
        [
            "api",
            "--method",
            "PATCH",
            f"repos/{repo}/hooks/{hook['id']}",
            "--input",
            "-",
        ],
        input_data=json.dumps(payload),
    )
    return json.loads(output or "{}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--webhook-url",
        dest="webhookUrl",
        default=os.environ.get("WEBHOOK_URL", ""),
        help="Webhook URL for repos without webhooks (or set WEBHOOK_URL)",
    )
    parser.add_argument(
        "owners",
        nargs="*",
        help="Users/orgs to scan (default: current gh user)",
    )
    args = parser.parse_args()

    webhookUrl = args.webhookUrl.strip()
    if webhookUrl:
        parsed = urlparse(webhookUrl)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            parser.error("provide a valid http(s) URL with --webhook-url or WEBHOOK_URL")

    try:
        repos = list_repos(args.owners)
    except (RuntimeError, json.JSONDecodeError) as exc:
        print(f"[error] failed to list repositories: {exc}", file=sys.stderr)
        return 1

    added = fixed = skipped = failed = 0
    for repo in repos:
        name = repo["nameWithOwner"]
        if repo.get("isArchived"):
            print(f"[skip] {name}: archived")
            skipped += 1
            continue
        if repo.get("viewerPermission") != "ADMIN":
            print(f"[skip] {name}: no admin permission ({repo.get('viewerPermission')})")
            skipped += 1
            continue

        try:
            hooks = list_hooks(name)
            if not hooks:
                if not webhookUrl:
                    print(
                        f"[error] {name}: no webhooks and no --webhook-url/WEBHOOK_URL provided",
                        file=sys.stderr,
                    )
                    failed += 1
                    continue
                print(f"[add] {name}: no webhook, creating...")
                hook = create_webhook(name, webhookUrl)
                print(f"[ok] {name}: created webhook id={hook.get('id', '?')}")
                added += 1
                continue

            for hook in hooks:
                url = (hook.get("config") or {}).get("url", "")
                if not is_discord_webhook(url) or has_github_suffix(url):
                    continue
                print(f"[fix] {name}: hook {hook['id']} missing /github, updating...")
                updated = fix_discord_webhook(name, hook)
                new_url = (updated.get("config") or {}).get("url", "")
                if not has_github_suffix(new_url):
                    raise RuntimeError(f"updated URL has no /github suffix: {new_url!r}")
                print(f"[ok] {name}: hook {hook['id']} now ends with /github")
                fixed += 1
        except (RuntimeError, json.JSONDecodeError) as exc:
            print(f"[error] {name}: {exc}", file=sys.stderr)
            failed += 1

    print(
        f"\nScanned {len(repos)} repo(s): added {added}, fixed {fixed}, "
        f"skipped {skipped}, failed {failed}"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
