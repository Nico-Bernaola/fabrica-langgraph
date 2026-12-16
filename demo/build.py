"""Builds the online demo: the same game, without a server and with simulated AI only.

Run it from the root:  uv run python demo/build.py target-folder
"""

import shutil
import sys
from pathlib import Path

WEB = Path(__file__).parent.parent / "factory" / "web"
# Like the server's, except for what a page can't set by itself. `connect-src 'none'`: nothing is sent anywhere.
CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'"


def build(target: Path):
    if target.exists() and any(target.iterdir()):
        sys.exit(f"{target} isn't empty")
    shutil.copytree(WEB, target / "web", ignore=shutil.ignore_patterns("index.html"))
    page = (WEB / "index.html").read_text()
    for before, after in {
        '<meta charset="utf-8">': f'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="{CSP}">\n<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">',
        "<body>": '<body class="demo">',
    }.items():
        assert page.count(before) == 1, before
        page = page.replace(before, after)
    (target / "index.html").write_text(page)
    (target / ".nojekyll").touch()


if __name__ == "__main__":
    build(Path(sys.argv[1]))
