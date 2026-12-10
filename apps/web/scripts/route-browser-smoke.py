"""Optional local browser smoke test. All API calls use synthetic fixtures."""
import os
import re
from urllib.parse import urlsplit, parse_qs

from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("LINGOLIFE_WEB_URL", "http://127.0.0.1:4173").rstrip("/")
parts = urlsplit(BASE)
if parts.scheme not in ("http", "https") or parts.hostname not in ("127.0.0.1", "localhost", "::1") or parts.path or parts.query or parts.fragment or parts.username:
    raise SystemExit("Use a local web origin, without path or credentials.")
ORIGIN = (parts.scheme, parts.netloc)
WORD = {"id": "route-smoke-word", "text": "fixture", "meaning": "测试词", "part": "n.", "phonetic": "", "example": "A fixture.", "mastery": "NEW"}
BANK = {"id": "route-smoke-bank", "name": "雅思测试词库", "words": [WORD]}
FIXTURES = {
    "/api/banks": {"banks": [BANK], "currentBankId": BANK["id"]},
    "/api/words": [WORD],
    "/api/legacy/backups": [],
    "/api/legacy/history": {"history": None},
    "/api/vocabulary/frequency/snapshots": [],
    "/api/vocabulary/breadth/status": {
        "date": "2026-01-01", "asOf": "2026-01-01T00:00:00Z",
        "today": {"actions": 0, "words": 0, "known": 0, "later": 0, "promoted": 0},
        "recommended": {"budget": 50, "left": 50, "handledIds": []},
        "deferred": 0, "due": 0, "states": [],
    },
}
errors = []
writes = []


def intercept(route):
    request = route.request
    url = urlsplit(request.url)
    if (url.scheme, url.netloc) != ORIGIN:
        route.abort()
        return
    if request.method == "POST" and url.path == "/api/practice/collocation-composition":
        route.fulfill(status=200, json={"item": {"id":"fixture-composition","support":"full","title":"Fixture","level":"B1","mode":"general","guidance":[],"prompt":"Write a paragraph","targets":[{"phrase":"handle it","meaning":"处理"}]}})
        return
    if request.method not in ("GET", "HEAD"):
        writes.append(f"{request.method} {url.path}")
        route.fulfill(status=405, json={"message": "Smoke test blocks all writes"})
        return
    if url.path == "/api" or url.path.startswith("/api/"):
        if url.path in FIXTURES:
            route.fulfill(status=200, json=FIXTURES[url.path])
        else:
            route.fulfill(status=404, json={"message": "No smoke fixture for this endpoint"})
        return
    route.continue_()


def sidebar(page, label):
    return page.locator("#app-navigation").get_by_role("link", name=label, exact=True)


def heading(page, label):
    expect(page.get_by_role("heading", name=label, exact=True)).to_be_visible()


def path_is(page, path):
    expect(page).to_have_url(re.compile(re.escape(BASE + path) + r"(?:[?#].*)?$"))


def run(browser):
    context = browser.new_context(viewport={"width": 1280, "height": 900}, service_workers="block")
    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    try:
        page.goto(BASE + "/unknown-route-smoke")
        heading(page, "页面不存在")
        expect(page).to_have_title("页面未找到 · LingoLife")
        sidebar(page, "我的词汇").click()
        path_is(page, "/vocabulary")
        heading(page, "我的词汇")
        expect(sidebar(page, "我的词汇")).to_have_attribute("aria-current", "location")
        print("PASS unknown route, lazy navigation, title, sidebar")

        page.goto(BASE + "/vocabulary/breadth?source=smoke")
        path_is(page, "/vocabulary/sprint")
        heading(page, "万词速览")
        assert parse_qs(urlsplit(page.url).query).get("source") == ["smoke"]
        expect(page.get_by_role("navigation", name="当前位置").get_by_role("link", name="我的词汇")).to_be_visible()
        page.reload()
        heading(page, "万词速览")
        expect(page).to_have_title("万词速览 · LingoLife")
        expect(page.get_by_role("button", name="开始学习", exact=True)).to_be_enabled()
        sidebar(page, "我的词汇").click()
        heading(page, "我的词汇")
        print("PASS legacy redirect, query preservation, reload, breadcrumb")

        page.get_by_role("button", name="＋ 添加词汇", exact=True).click()
        field = page.get_by_label("单词或短语", exact=False)
        field.fill("unsaved fixture")
        dismissed = []
        def dismiss(dialog):
            dismissed.append(dialog.type)
            dialog.dismiss()
        page.once("dialog", dismiss)
        sidebar(page, "目标词库").click()
        path_is(page, "/vocabulary")
        expect(field).to_have_value("unsaved fixture")
        assert dismissed == ["confirm"], dismissed

        page.set_viewport_size({"width": 390, "height": 844})
        menu = page.get_by_role("button", name="切换导航菜单")
        menu.click()
        expect(menu).to_have_attribute("aria-expanded", "true")
        page.once("dialog", dismiss)
        sidebar(page, "目标词库").click()
        expect(menu).to_have_attribute("aria-expanded", "true")
        expect(field).to_have_value("unsaved fixture")
        assert dismissed == ["confirm", "confirm"], dismissed
        accepted = []
        def accept(dialog):
            accepted.append(dialog.type)
            dialog.accept()
        page.once("dialog", accept)
        sidebar(page, "目标词库").click()
        path_is(page, "/wordbooks")
        expect(menu).to_have_attribute("aria-expanded", "false")
        assert accepted == ["confirm"], accepted
        print("PASS cancelled/accepted guards and mobile menu")

        search = page.get_by_role("textbox", name="搜索词汇", exact=True)
        search.fill("fixture")
        expect(page).to_have_url(re.compile(r"/wordbooks\?.*q=fixture"))
        page.reload()
        expect(search).to_have_value("fixture")
        page.set_viewport_size({"width": 1280, "height": 900})
        sidebar(page, "我的词汇").click()
        path_is(page, "/vocabulary")
        page.go_back()
        expect(search).to_have_value("fixture")
        assert parse_qs(urlsplit(page.url).query).get("q") == ["fixture"]
        page.go_forward()
        path_is(page, "/vocabulary")
        heading(page, "我的词汇")
        print("PASS bank filters, reload, back and forward")

        page.goto(BASE + "/wordbooks#bank-management")
        expect(page.locator("#bank-management")).to_have_attribute("open", "")
        expect(page.locator("#bank-management").get_by_role("heading", name="我的词库", exact=True)).to_be_visible()
        print("PASS direct management anchor opens collapsed section")

        page.get_by_role("button", name="＋ 手动添加", exact=True).click()
        bank_draft = page.locator("#word-editor").get_by_label("单词或短语")
        bank_draft.fill("cached bank draft")
        sidebar(page, "学习首页").click()
        path_is(page, "/dashboard")
        assert page.evaluate("!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        sidebar(page, "目标词库").click()
        expect(bank_draft).to_have_value("cached bank draft")
        print("PASS cached bank draft remains protected outside the bank view")

        page.get_by_role("button", name="取消", exact=True).click()
        page.goto(BASE + "/practice")
        quiz = page.get_by_role("region", name="义项辨析和语境填空")
        quiz.get_by_label("练习方式").select_option("collocation-production")
        quiz.get_by_role("button", name="多词块综合表达").click()
        quiz.get_by_role("button", name="开始综合表达").click()
        composition = quiz.get_by_label("综合英文表达")
        composition.fill("I can handle it carefully.")
        assert page.evaluate("!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        page.once("dialog", dismiss)
        sidebar(page, "故事阅读").click()
        path_is(page, "/practice")
        expect(composition).to_have_value("I can handle it carefully.")
        print("PASS nested expression is protected on unload and cancelled navigation")

        assert not writes, f"Unexpected writes blocked: {writes}"
        assert not errors, f"Browser runtime errors: {errors}"
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        executable = os.environ.get("LINGOLIFE_CHROMIUM")
        browser = playwright.chromium.launch(**({"executable_path": executable} if executable else {}))
        try:
            run(browser)
        finally:
            browser.close()
    print("Browser smoke passed with synthetic fixtures; real API and database need separate verification.")
