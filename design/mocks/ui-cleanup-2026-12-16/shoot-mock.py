"""案の画面と比較の画面を PNG に撮る。

使い方: python3 shoot-mock.py
  after/<screen>.png   … index.html の案（390x844・2倍）
  <n>-<screen>-compare.png … compare.html のいまと案の横並び（2倍）
前提: before/<screen>.png（shoot-current.py で撮った本番の切り抜き）がある。
"""

from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent.resolve()
SCREENS = ["top", "blog", "post", "post-body"]


def main() -> None:
    (HERE / "after").mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        phone = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        for s in SCREENS:
            phone.goto(f"file://{HERE}/index.html?screen={s}")
            phone.evaluate("document.fonts.ready")
            phone.wait_for_timeout(300)
            phone.screenshot(path=str(HERE / "after" / f"{s}.png"))
        wide = browser.new_page(viewport={"width": 1180, "height": 940}, device_scale_factor=2)
        for i, s in enumerate(SCREENS, 1):
            wide.goto(f"file://{HERE}/compare.html?screen={s}")
            wide.evaluate("document.fonts.ready")
            wide.wait_for_timeout(300)
            wide.screenshot(path=str(HERE / f"{i}-{s}-compare.png"), full_page=True)
        browser.close()


if __name__ == "__main__":
    main()
