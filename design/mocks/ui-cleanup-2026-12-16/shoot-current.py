"""本番のいまの画面を 390x844(2倍) と 1280 幅で撮る。

使い方: python3 shoot-current.py
出力: current/<name>-390.png（全体）・current/<name>-390-top.png（最初の画面）・current/<name>-1280.png
"""

from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "https://furugen-island.com/my_site"
PAGES = {
    "top": "",
    "blog": "/blog",
    "post": "/blog/async_await_with_forEach",
    "profile": "/profile",
    "skills": "/skills",
    "book": "/book",
    "game": "/game",
    "rpg": "/rpg",
    "contact": "/contact",
}
OUT = Path(__file__).parent / "current"


def main() -> None:
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, height, scale, suffix in ((390, 844, 2, "390"), (1280, 800, 1, "1280")):
            ctx = browser.new_context(
                viewport={"width": width, "height": height},
                device_scale_factor=scale,
                color_scheme="light",
                reduced_motion="reduce",
            )
            page = ctx.new_page()
            for name, path in PAGES.items():
                page.goto(BASE + path, wait_until="networkidle", timeout=60000)
                page.wait_for_timeout(1500)
                page.screenshot(path=str(OUT / f"{name}-{suffix}-top.png"))
                page.screenshot(path=str(OUT / f"{name}-{suffix}.png"), full_page=True)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
