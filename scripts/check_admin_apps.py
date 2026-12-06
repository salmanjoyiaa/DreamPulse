from playwright.sync_api import sync_playwright


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        logs: list[str] = []
        page.on("console", lambda m: logs.append(f"{m.type}:{m.text}"))
        page.on("pageerror", lambda e: logs.append(f"PAGEERROR:{e}"))

        page.goto("http://localhost:3000/login", wait_until="domcontentloaded")
        page.locator("form input[type=text]").type("aisha.khan@dreamstays.demo", delay=10)
        page.locator("form input[type=password]").type("DreamPulse!2026", delay=10)
        with page.expect_navigation(timeout=20000):
            page.locator("button[type=submit]").click()

        page.goto("http://localhost:3000/admin", wait_until="networkidle")
        page.wait_for_timeout(8000)

        page.evaluate(
            """() => {
              const el = [...document.querySelectorAll('h3')]
                .find((h) => h.textContent && h.textContent.includes('Top applications'));
              if (el) el.scrollIntoView();
            }"""
        )
        page.wait_for_timeout(500)

        html = page.content()
        print("has Cursor in html", "Cursor" in html)
        print("has No app time", "No app time" in html)
        section = page.locator("text=Top applications").locator("xpath=ancestor::section[1]")
        print("section count", section.count())
        if section.count():
            print("section text:", section.inner_text()[:800])

        print("pageerrors", [l for l in logs if "PAGEERROR" in l or l.startswith("error:")][:12])
        page.screenshot(path=r"d:\Vibe\DreamPulse\.tmp-admin-apps.png", full_page=True)
        browser.close()


if __name__ == "__main__":
    main()
