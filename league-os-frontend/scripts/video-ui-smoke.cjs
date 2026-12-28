// Isolated browser smoke test. All /api requests are fulfilled in memory: no DB writes.
// Requires Playwright available to Node, installed Edge, and `ng build`.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");

(async () => {
    let origin = process.env.VIDEO_TEST_ORIGIN;
    let server;
    if (!origin) {
        const root = path.resolve("dist/arman/browser");
        const mime = {
            ".js": "text/javascript",
            ".css": "text/css",
            ".html": "text/html",
            ".jpg": "image/jpeg",
            ".png": "image/png",
            ".svg": "image/svg+xml",
            ".ttf": "font/ttf",
            ".webp": "image/webp",
        };
        server = http.createServer(async (req, res) => {
            try {
                let file = path.resolve(
                    root,
                    "." +
                        decodeURIComponent(
                            new URL(req.url, "http://localhost").pathname,
                        ),
                );
                if (file !== root && !file.startsWith(root + path.sep)) {
                    res.writeHead(403).end();
                    return;
                }
                if (!path.extname(file)) file = path.join(root, "index.html");
                const body = await fs.readFile(file);
                res.writeHead(200, {
                    "Content-Type":
                        mime[path.extname(file)] || "application/octet-stream",
                }).end(body);
            } catch {
                res.writeHead(404).end();
            }
        });
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        server.unref();
        origin = `http://127.0.0.1:${server.address().port}`;
    }
    if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
        throw new Error("Only a local test server is allowed");
    const output = path.resolve(
        process.env.VIDEO_TEST_OUTPUT || "test-results/videos",
    );
    await fs.mkdir(output, { recursive: true });
    const browser = await chromium.launch({
        channel: "msedge",
        headless: true,
    });
    const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        hasTouch: true,
    });
    try {
        await context.addInitScript(() =>
            localStorage.setItem("access_token", "local-video-ui-fixture"),
        );
        const photos = [
            "match-action",
            "match-duel",
            "match-strike",
            "team-emotion",
        ];
        const titles = [
            "Водоканал — КРИКС · Обзор матча",
            "Наш район. Наш футбол.",
            "Голы тура: игра до свистка",
            "По одну сторону поля",
            "Соляное — Голд · Все голы",
            "ЧЭТК — ЧТСиГХ · Лучшие моменты",
            "Вечерний футбол Дворовой лиги",
            "Герои нашего двора",
        ];
        let videos = titles.map((title, i) => ({
            id: i + 1,
            title,
            communityId: 1,
            coverUrl: `/brand/photos/${photos[i % photos.length]}.jpg`,
            embedUrl: "https://vkvideo.ru/video_ext.php?oid=-1&id=2&autoplay=0",
            status: "published",
            showOnHome: true,
            sortOrder: i,
            publishedAt: "2026-10-25T12:00:00Z",
            tournamentId: null,
            matchId: null,
        }));
        const calls = [];
        let savedMarks;
        Object.assign(videos[0], {matchId:42, marks:[{eventId:11,second:42},{eventId:12,second:3}]});
        const newsTitles = [
            "Жеребьёвка «Дворовой лиги»: рейтинг против случайности!",
            "«Дворовая лига» меняется: первые документы и Совет представителей команд!",
            "Сегодня определится чемпион «Дворовой лиги»!",
            "«Альгешево» сыграет в суперфинале «Дворовой лиги»",
            "Финал уже близко: определились участники решающих матчей турнира",
            "Не всё идёт по плану. Разбираем спорные моменты Дворовой лиги",
        ];
        const news = newsTitles.map((title, i) => ({
            id: i + 1,
            title,
            slug: `layout-fixture-${i + 1}`,
            content: "Тестовые данные для проверки вёрстки",
            coverUrl: `/brand/photos/${photos[i % photos.length]}.jpg`,
            publishedAt: "2026-10-21T12:00:00Z",
        }));
        await context.route("**/api/**", async (route) => {
            const request = route.request();
            const url = new URL(request.url());
            const endpoint = url.pathname;
            calls.push(`${request.method()} ${endpoint}`);
            const json = (data) =>
                route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify(data),
                });
            if (endpoint === "/api/auth/me")
                return json({
                    id: 99,
                    username: "fixture",
                    firstName: "Тест",
                    lastName: "Организатор",
                    email: null,
                    roles: [],
                    communities: [
                        {
                            id: 1,
                            name: "Дворовая лига",
                            slug: "yard",
                            role: "admin",
                        },
                    ],
                });
            if (endpoint === "/api/communities")
                return json([
                    {
                        id: 1,
                        name: "Дворовая лига",
                        slug: "yard",
                        role: "admin",
                        canManageMembers: false,
                        canManageTournaments: true,
                    },
                ]);
            if (endpoint === "/api/communities/1/videos/options")
                return json({
                    tournaments: [{ id: 8, name: "Осенний кубок 2026" }],
                    matches: [],
                });
            if (endpoint === "/api/communities/1/videos/1/marks" && request.method() === "PUT") {
                savedMarks = request.postDataJSON();
                return json(savedMarks.marks);
            }
            if (endpoint === "/api/communities/1/videos") {
                if (request.method() === "POST") {
                    const payload = request.postDataJSON();
                    const saved = {
                        ...payload,
                        id: 100,
                        communityId: 1,
                        embedUrl:
                            "https://vkvideo.ru/video_ext.php?oid=-1&id=2&autoplay=0",
                        publishedAt: null,
                    };
                    videos.push(saved);
                    return json(saved);
                }
                return json({
                    items: videos,
                    total: videos.length,
                    homeCount: videos.filter(
                        (v) => v.status === "published" && v.showOnHome,
                    ).length,
                    page: 1,
                    limit: 20,
                });
            }
            if (endpoint === "/api/matches/42/protocol")
                return json({
                    match: {
                        id: 42, status: "finished", round: "4 тур",
                        matchDateTime: "2026-10-25T12:00:00Z",
                        tournament: {
                            id: 8, name: "Осенний кубок",
                            season: { name: "2026" },
                            competition: { name: "Тестовая лига" },
                        },
                        homeTeam: { id: 1, name: "Водоканал", score: 2 },
                        awayTeam: { id: 2, name: "КРИКС", score: 1 },
                    },
                    rosters: { home: [], away: [] }, officials: [],
                    events: [
                        {id:11, type:"goal", minute:8},
                        {id:12, type:"yellow_card", minute:8},
                        {id:13, type:"substitution", minute:15},
                        {id:14, type:"red_card", minute:20},
                    ].map(event => ({...event, half:1, team:{id:1,name:"Водоканал"}})),
                });
            if (endpoint === "/api/videos/match/42")
                return json([
                    { ...videos[0], matchId: 42, durationSec: 123, category: "Обзор" },
                    { ...videos[1], matchId: 42, title: "Водоканал — КРИКС · Матч", durationSec: 2055, marks: [{eventId:13,second:85}] },
                ]);
            if (endpoint === "/api/videos/tv")
                return json({
                    serverTime: Date.parse("2026-12-23T19:00:00+03:00") + 97000,
                    items: videos
                        .filter((v) => v.status === "published")
                        .map((v, i) => ({
                            ...v,
                            category: i ? "Матч" : "Обзор",
                            durationSec: 100,
                            tvOrder: i,
                            matchId: i ? null : 42,
                        })),
                });
            if (endpoint === "/api/videos")
                return json(
                    videos
                        .filter((v) => v.status === "published" && v.showOnHome)
                        .slice(0, 8),
                );
            if (endpoint === "/api/tournaments/active") return json(null);
            if (endpoint === "/api/news/home/selection")
                return json({
                    featured: news.slice(0, 3),
                    feed: news.slice(3),
                });
            if (endpoint === "/api/news") return json(news);
            if (endpoint === "/api/players/ticker")
                return json({ players: [], birthdays: [] });
            if (endpoint === "/api/feature-flags")
                return json({
                    tournamentBuilder: false,
                    multiStagePublicView: true,
                });
            return json([]);
        });
        // Never contact VK during a fixture test, but retain a real iframe DOM for lifecycle checks.
        await context.route("https://vkvideo.ru/**", (route) =>
            route.fulfill({
                status: 200,
                contentType: "text/html; charset=utf-8",
                body: '<html><body style="background:#111;color:white">Тестовый плеер (без обращения к ВК)</body></html>',
            }),
        );
        await context.route("https://vk.ru/js/api/videoplayer.js", (route) =>
            route.fulfill({
                contentType: "text/javascript",
                body: `window.VK = {VideoPlayer: frame => {
                const events = {};
                queueMicrotask(()=>events.inited());
                return {on:(key,cb)=>events[key]=cb, getDuration:()=>100, getCurrentTime:()=>1,
                    mute(){frame.dataset.muted="yes"}, unmute(){frame.dataset.muted="no"},
                    isMuted:()=>frame.dataset.muted==="yes",
                    play(){
                        // VK may restore a previous volume during startup.
                        this.unmute();
                        events.volumechange();
                        events.timeupdate();
                        events.autoplaySoundProhibited();
                    }, destroy(){},
                    seek:t=>frame.dataset.offset=t};
            }}`,
            }),
        );
        const page = await context.newPage();
        const browserErrors = [];
        page.on("pageerror", (error) => browserErrors.push(error.message));
        page.on("console", (message) => {
            // Angular's ErrorHandler reports caught template failures via console.
            // Asset-network denials in a restricted test runner are not JS errors.
            if (
                message.type() === "error" &&
                /^(ERROR|TypeError|ReferenceError|RangeError)/.test(
                    message.text(),
                )
            )
                browserErrors.push(message.text());
        });
        await page.goto(`${origin}/`);
        const mini = page.locator("app-mini-tv");
        const frame = page.locator("app-vk-broadcast iframe");
        const live = mini.locator("iframe");
        const modal = mini.locator("dialog:modal");
        const nav = page.locator(".header__nav--desktop");
        await page.waitForFunction(() =>
            Number(document.querySelector("app-mini-tv iframe")?.dataset.offset) >= 97,
        );
        assert.equal(await live.getAttribute("data-muted"), "yes");
        assert.equal(await mini.locator('[role="status"]').count(), 0);
        await live.and(page.getByTitle(titles[1])).waitFor({ timeout: 7000 });
        assert.equal(await frame.count(), 1, "Only one player after rollover");
        const originalFrame = await live.elementHandle();
        const panel = mini.locator("dialog");
        const grip = mini.locator(".grip");
        const gripCenter = async () => {
            const r = await grip.boundingBox();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        };
        const start = await panel.boundingBox();
        const mouse = await gripCenter();
        await page.mouse.move(mouse.x, mouse.y);
        await page.mouse.down();
        await page.mouse.move(mouse.x - 530, mouse.y - 210, { steps: 8 });
        await page.mouse.up();
        const moved = await panel.boundingBox();
        assert.ok(Math.abs(start.x - moved.x - 530) < 2);
        assert.ok(Math.abs(start.y - moved.y - 210) < 2);
        await mini.locator(".sound").click();
        assert.equal(await live.getAttribute("data-muted"), "no");
        await mini.locator(".expand").click();
        await modal.waitFor();
        assert.equal(await grip.count(), 0);
        await page.keyboard.press("Escape");
        await modal.waitFor({ state: "detached" });
        assert.deepEqual(await panel.boundingBox(), moved);
        await nav.locator('a[href="/news"]').click();
        await page.waitForURL(/\/news$/);
        await page.locator("a.header__logo").first().click();
        await page.waitForURL(`${origin}/`);
        assert.ok(await originalFrame.evaluate(el => el.isConnected));
        assert.deepEqual(await panel.boundingBox(), moved);
        assert.equal(await live.getAttribute("data-muted"), "no");
        await page.reload();
        await live.waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(await panel.boundingBox(), moved, "Reload restores free placement");
        const mobileFrame = await live.elementHandle();
        await page.setViewportSize({ width: 375, height: 844 });
        const cdp = await context.newCDPSession(page);
        const touch = (type, ...touchPoints) =>
            cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
        await touch("touchStart", await gripCenter());
        await touch("touchMove", { x: 4, y: 4 });
        await touch("touchEnd");
        await page.waitForFunction(() => {
            const rect = document.querySelector("app-mini-tv dialog").getBoundingClientRect();
            return rect.x > 0 && rect.x < 16 && rect.y > 0 && rect.y < 16;
        });
        const mobileMenu = page.locator(".header__action--menu");
        await mobileMenu.tap();
        await page.locator("#header-menu").waitFor();
        assert.ok(await grip.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return !el.contains(document.elementFromPoint(r.x + 10, r.y + 10));
        }), "Mobile navigation covers the player");
        await mobileMenu.tap();
        await page.locator("#header-menu").waitFor({ state: "detached" });
        await grip.tap();
        await page.waitForFunction(() =>
            document.querySelector("app-mini-tv dialog").getBoundingClientRect().x > 85,
        );
        await grip.press("Enter");
        await page.waitForFunction(() =>
            document.querySelector("app-mini-tv dialog").getBoundingClientRect().y > 500,
        );
        await grip.press("Space");
        await page.waitForFunction(() =>
            document.querySelector("app-mini-tv dialog").getBoundingClientRect().x < 16,
        );
        await page.setViewportSize({ width: 844, height: 375 });
        await touch("touchStart", await gripCenter());
        await touch("touchMove", { x: 840, y: 370 });
        await touch("touchEnd");
        await cdp.detach();
        const rotated = await panel.boundingBox();
        assert.ok(rotated.x > 550 && rotated.x + rotated.width <= 844);
        assert.ok(rotated.y > 120 && rotated.y + rotated.height <= 375);
        assert.ok(await mobileFrame.evaluate(el => el.isConnected));
        await page.setViewportSize({ width: 375, height: 844 });
        await grip.press("Enter");
        await page.waitForFunction(() =>
            document.querySelector("app-mini-tv dialog").getBoundingClientRect().x < 16,
        );
        await mini.getByLabel("Закрыть эфир").click();
        await live.waitFor({ state: "detached" });
        const revisit = await context.newPage();
        await revisit.goto(`${origin}/`);
        const restored = await revisit.locator("app-mini-tv dialog").boundingBox();
        assert.ok(restored.x < 30 && restored.y > 600, "New tab restores the mobile corner");
        await revisit.close();
        await page.reload();
        await page.locator(".news-preview .story").first().waitFor();
        for (const width of [1920, 1440, 1024, 768, 375]) {
            await page.setViewportSize({ width, height: 1100 });
            const preview = page.locator(".news-preview");
            await preview.scrollIntoViewIfNeeded();
            await preview
                .locator("img")
                .evaluateAll((images) =>
                    Promise.all(
                        images.map((img) => img.decode().catch(() => {})),
                    ),
                );
            await page.evaluate(() => document.fonts.ready);
            assert.equal(
                await preview.locator(".story,.entry").count(),
                6,
                "All six news links must remain available",
            );
            assert.equal(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                ),
                true,
                `News overflow at ${width}`,
            );
            if (width >= 1024) {
                assert.equal(await preview.locator(".entry").count(), 3);
                const featured = await preview.locator(".lead").boundingBox();
                const side = await preview.locator("aside").boundingBox();
                assert.ok(
                    featured.x + featured.width <= side.x,
                    "News columns should not overlap",
                );
            }
            await preview.screenshot({
                path: path.join(output, `news-${width}.png`),
            });
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.locator("#videos").scrollIntoViewIfNeeded();
        try {
            await page
                .locator(".video-card")
                .first()
                .waitFor({ timeout: 12000 });
        } catch (error) {
            console.error("API calls:", calls);
            console.error(
                (await page.locator("body").innerText()).slice(-1500),
            );
            throw error;
        }
        assert.equal(await page.locator(".video-card").count(), 8);
        assert.equal(await page.locator("iframe").count(), 0);
        await page.locator("#videos").scrollIntoViewIfNeeded();
        await page
            .locator("#videos img")
            .evaluateAll((images) =>
                Promise.all(images.map((img) => img.decode().catch(() => {}))),
            );
        await page
            .locator("#videos")
            .screenshot({ path: path.join(output, "videos-desktop.png") });
        const originalUrl = page.url();
        await page.locator(".video-card").first().click();
        try {
            await page
                .locator("app-video-player iframe")
                .waitFor({ timeout: 12000 });
        } catch (error) {
            console.error(
                "Dialog DOM:",
                await page.locator(".cdk-overlay-container").innerHTML(),
            );
            await page.screenshot({
                path: path.join(output, "dialog-failure.png"),
            });
            throw error;
        }
        assert.equal(page.url(), originalUrl);
        assert.equal(await page.locator("iframe").count(), 1);
        await page
            .getByRole("button", { name: "Закрыть видео", exact: true })
            .click();
        await page.locator("app-video-player").waitFor({ state: "detached" });
        assert.equal(await page.locator("iframe").count(), 0);
        assert.equal(
            await page
                .locator(".video-card")
                .first()
                .evaluate((el) => el === document.activeElement),
            true,
        );
        await page.locator(".video-card").first().press("Enter");
        await page.locator("app-video-player iframe").waitFor();
        await page.keyboard.press("Escape");
        await page.locator("app-video-player").waitFor({ state: "detached" });
        for (const width of [768, 375]) {
            await page.setViewportSize({ width, height: 900 });
            await page.locator("#videos").scrollIntoViewIfNeeded();
            assert.equal(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                ),
                true,
                `Home overflow at ${width}`,
            );
            await page
                .locator("#videos")
                .screenshot({ path: path.join(output, `videos-${width}.png`) });
        }
        await page.locator(".video-card").first().click();
        await page.locator("app-video-player iframe").waitFor();
        assert.equal(
            await page
                .locator("app-video-player")
                .evaluate(
                    (el) => el.getBoundingClientRect().width <= innerWidth,
                ),
            true,
        );
        await page
            .locator("app-video-player")
            .screenshot({ path: path.join(output, "player-mobile.png") });
        await page
            .getByRole("button", { name: "Закрыть видео", exact: true })
            .click();
        await page.setViewportSize({ width: 1440, height: 1000 });
        await nav.locator('a[href="/tv"]').click();
        await page.locator(".tv .poster button").click();
        await modal.waitFor();
        await live.waitFor();
        await mini.locator(".expand").click();
        await page.locator("a.header__logo").first().click();
        await page.locator(".video-card").first().press("Enter");
        await page.locator("app-video-player iframe").waitFor();
        assert.equal(await frame.count(), 0);
        await page.keyboard.press("Escape");
        await live.waitFor();
        await mini.locator("a").click();
        await page.waitForURL(/\/tv$/);
        await page.locator('.tv a[href="/matches/42/protocol"]').click();
        const recordings = page.locator("app-match-player");
        const choices = recordings.locator(".recording");
        await choices.first().waitFor({ timeout: 6000 });
        assert.equal(await choices.count(), 2);
        assert.equal(await recordings.locator("iframe").count(), 0);
        const score = await page.getByLabel("Счёт матча").boundingBox();
        assert.ok((await choices.first().boundingBox()).y > score.y + score.height);
        const seeked = time => page.waitForFunction(t => document.querySelector("app-match-player iframe")?.dataset.offset === String(t), time, {timeout:5000});
        const events = page.locator(".log .watch-event");
        assert.equal(await events.count(), 3);
        await page.locator(".marker").filter({hasText:"8′"}).click();
        await events.nth(2).waitFor({state:"detached",timeout:3500});
        assert.equal(await events.count(), 2);
        await events.filter({hasText:"0:42"}).click();
        await seeked(37);
        assert.equal(await recordings.locator(".moment").innerText(), "8′ · Гол · На видео 0:42");
        const media = await recordings.locator("iframe").elementHandle();
        await events.filter({hasText:"0:03"}).click();
        await seeked(0);
        assert.ok(await media.evaluate(el => el.isConnected));
        await events.filter({hasText:"0:42"}).click();
        await seeked(37);
        assert.equal(await live.count(), 0);
        await page.locator(".marker").filter({hasText:"15′"}).click();
        await seeked(80);
        await recordings.locator("iframe").and(page.getByTitle("Водоканал — КРИКС · Матч")).waitFor();
        assert.equal(await frame.count(), 1);
        await page.setViewportSize({ width: 375, height: 812 });
        assert.ok(await recordings.evaluate(el => el.getBoundingClientRect().right <= innerWidth));
        await recordings.getByRole("button", { name: /Закрыть видео/ }).click();
        await live.waitFor();
        assert.equal(await recordings.locator("iframe").count(), 0);
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goBack();
        await page.waitForURL(/\/tv$/);
        await page.getByText("С начала", { exact: false }).first().click();
        await page.waitForURL(/video=/);
        await live.waitFor({ state: "detached" });
        await frame.waitFor();
        await page.getByText("Вернуться в эфир").click();
        await page.waitForURL(/watch=1/);
        await modal.waitFor();
        await live.waitFor();
        assert.equal(await frame.count(), 1);
        await page.goto(`${origin}/tv`);
        await page.locator(".tv .poster").waitFor();
        assert.equal(await frame.count(), 0);
        await page.screenshot({ path: path.join(output, "tv-desktop.png") });
        await page.setViewportSize({ width: 375, height: 900 });
        await page
            .locator(".tv")
            .screenshot({ path: path.join(output, "tv-mobile.png") });
        assert.ok(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
            "TV mobile overflow",
        );
        await page.locator(".tv nav").getByText("Видеотека").click();
        await page.setViewportSize({ width: 1440, height: 1100 });
        await page.locator(".tv .card").last().waitFor();
        await page.screenshot({path:path.join(output,"tv-library.png")});
        await page.setViewportSize({width:375,height:900});
        await page.getByLabel("Поиск по названию").fill("ВОДОКАНАЛ");
        assert.equal(await page.locator(".tv .card").count(), 1);
        await page.locator(".tv .card").click();
        await page.waitForURL(/video=1/);
        await frame.waitFor();
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto(`${origin}/dashboard/videos`);
        await page.getByRole("button", {name:"Отметки событий: " + titles[0]}).click();
        const editor = page.locator("app-video-marks-dialog");
        const saveMarks = editor.locator(".save");
        await editor.locator("#mark-11").waitFor();
        assert.equal(await editor.locator("#mark-11").inputValue(), "0:42");
        await editor.locator("#mark-11").fill("1:40");
        await editor.locator("[aria-invalid=true]").waitFor();
        assert.ok(await saveMarks.isDisabled());
        await editor.locator("#mark-11").fill("1:10");
        await editor.getByLabel("Проверить повтор").first().click();
        assert.equal(await editor.locator("iframe").getAttribute("data-offset"),"65");
        await editor.getByLabel("Убрать отметку").nth(1).click();
        await editor.getByRole("button", {name:"Из плеера", exact:true}).nth(2).click();
        await editor.screenshot({path:path.join(output,"marks-desktop.png")});
        await page.setViewportSize({width:375,height:812});
        await editor.screenshot({path:path.join(output,"marks-mobile.png")});
        assert.ok(await editor.evaluate(el=>el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth));
        await saveMarks.click();
        await editor.waitFor({state:"detached"});
        assert.deepEqual(savedMarks,{matchId:42, marks:[{eventId:11,second:70},{eventId:13,second:1}]});
        await page.setViewportSize({width:1440,height:1000});
        await page.getByText("Показать программу ТВ", { exact: false }).click();
        await page.locator(".schedule time").first().waitFor();
        assert.equal(await page.locator(".schedule time").count(), 8);
        await page.screenshot({path:path.join(output,"tv-admin.png")});
        await page
            .getByRole("button", { name: "Редактировать: " + titles[0] })
            .click();
        await page.getByText("Узнать длительность в ВК").click();
        await page.getByText("Подставить 100 сек.").waitFor();
        await page.getByText("Закрыть плеер").click();
        await page.getByRole("button", { name: "Отмена", exact: true }).click();
        await page
            .getByRole("button", { name: "+ Добавить видео", exact: true })
            .waitFor();
        await page
            .getByRole("button", { name: "+ Добавить видео", exact: true })
            .click();
        await page
            .getByRole("button", { name: "Сохранить черновик", exact: true })
            .click();
        await page
            .getByRole("alert")
            .filter({ hasText: "Проверьте название" })
            .waitFor();
        assert.equal(
            calls.some((call) => call === "POST /api/communities/1/videos"),
            false,
        );
        await page
            .getByLabel("Название *", { exact: true })
            .fill("Обзор матча · Тестовый черновик");
        await page
            .getByLabel("Ссылка ВК или код вставки *", { exact: true })
            .fill("https://vkvideo.ru/video-1_2");
        await page.getByLabel("Порядок в цикле").fill("0");
        await page
            .getByRole("button", { name: "Сохранить черновик", exact: true })
            .click();
        await page
            .getByText("Для эфира нужна длительность в секундах.")
            .waitFor();
        await page.getByLabel("Длительность, сек.").fill("125");
        await page
            .locator(".editor")
            .screenshot({ path: path.join(output, "editor-desktop.png") });
        await page.setViewportSize({ width: 375, height: 900 });
        assert.equal(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
            "Editor mobile overflow",
        );
        await page
            .locator(".editor")
            .screenshot({ path: path.join(output, "editor-mobile.png") });
        await page
            .getByRole("button", { name: "Сохранить черновик", exact: true })
            .click();
        await page
            .getByRole("status")
            .filter({ hasText: "Черновик сохранён" })
            .waitFor();
        assert.equal(videos.length, 9);
        assert.equal(videos[8].status, "draft");
        assert.equal(videos[8].autoMatch, true);
        assert.equal(videos[8].showOnHome, false);
        assert.equal(videos[8].durationSec, 125);
        assert.equal(videos[8].tvOrder, 0);
        assert.deepEqual(browserErrors, [], "Unexpected browser errors");
        console.log(
            JSON.stringify(
                {
                    result: "PASS",
                    screenshots: output,
                    checks: [
                        "eight cards",
                        "six news articles: three featured + three side",
                        "news columns align on 1024/1440/1920 widths",
                        "no autoplay after dismissal and reload",
                        "modal stays on site",
                        "one player",
                        "close removes iframe",
                        "focus restored",
                        "keyboard Escape",
                        "375/768/1440 layout",
                        "form validation",
                        "mouse and touch dragging, corner tap, rotation, position after expand and navigation",
                        "position restored after reload and in a new tab at another screen size",
                        "floating TV, muted start, rollover, same frame across routes, session dismissal, exclusive playback, replay, mobile",
                        "draft save (mock API only)",
                        "inline protocol playback, two recordings, mobile, TV suspension and resumption",
                    "event marks: grouped events, five-second lead, recording switch, manual input, capture, preview and save",
                    ],
                },
                null,
                2,
            ),
        );
    } finally {
        await context.close();
        await browser.close();
        if (server) await new Promise((resolve) => server.close(resolve));
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
