/* Адрес этого скрипта нужен для регистрации service worker.
   currentScript доступен только пока скрипт выполняется, поэтому читаем сразу. */
const SCRIPT_URL = document.currentScript ? document.currentScript.src : "";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;


/* ===== ЭКРАН ЗАГРУЗКИ: МЕРЦАЮЩИЕ ASCII-ЗВЁЗДОЧКИ =====
   Показывается один раз за визит (при первом открытии любой страницы).
   Звёздочки плавно появляются, мерцают, потом весь экран растворяется.
   Каждая «- -» в рисунке ниже становится звездой в этом месте экрана. */

const LOADER_EVERY_PAGE = false;   // true: показывать при каждом открытии страницы
const LOADER_MIN_MS = 1100;        // минимум, сколько экран висит
const LOADER_MAX_MS = 3000;        // максимум, даже если сайт ещё грузится
const LOADER_FADE_MS = 500;        // растворение экрана
const LOADER_KEY = "polina-loader-seen";

const STAR_ART = `
                     |
 |                  - -
- -                  |                           |
 |                                              - -
                                                 |
                                             |
                                            - -
                                             |                       |
                                                                    - -
                                                                     |

                                     |
                                    - -
                                     |                  |
                                                       - -
                                                        |


     |
    - -
     |                                                                 |
        |                                                             - -
       - -            |                                                |
        |            - -
                      |

                                                   |
                                                  - -
                                                   |
                               |
                              - -                                    |
                               |                                    - -
                                                                     |


                                               |
                                              - -                              |
                                               |                              - -
                                                                               |



                                            |
                                           - -
                                            |


                                                                           |                     |
                                                                          - -                   - -
                                                                           |                     |
`;

// Освобождается, когда экран загрузки начал растворяться (или его вообще нет)
let siteReady = Promise.resolve();

(function loader() {
    if (reduceMotion || !document.body) return;

    if (!LOADER_EVERY_PAGE) {
        try {
            if (sessionStorage.getItem(LOADER_KEY)) return;
            sessionStorage.setItem(LOADER_KEY, "1");
        } catch (error) {}
    }

    // Ищем в рисунке центры звёзд: это все «- -»
    const rows = STAR_ART.split("\n");
    const COLS = 100;
    const stars = [];

    rows.forEach((row, y) => {
        const pattern = /- -/g;
        let match;

        while ((match = pattern.exec(row))) {
            stars.push({ x: match.index + 1, y });
        }
    });

    if (!stars.length) return;

    const overlay = document.createElement("div");
    overlay.className = "loader";
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.setProperty("--loader-fade", LOADER_FADE_MS + "ms");

    stars.forEach(star => {
        const el = document.createElement("span");
        el.className = "loader-star";
        el.textContent = " | \n- -\n | ";
        el.style.left = ((star.x + 0.5) / COLS * 100) + "%";
        el.style.top = ((star.y + 0.5) / rows.length * 100) + "%";
        el.style.setProperty("--d", Math.round(Math.random() * 600) + "ms");        // когда появится
        el.style.setProperty("--t", Math.round(900 + Math.random() * 900) + "ms");  // как быстро мерцает
        overlay.appendChild(el);
    });

    document.body.appendChild(overlay);

    let resolveReady;
    siteReady = new Promise(resolve => { resolveReady = resolve; });

    const startedAt = performance.now();
    let hidden = false;

    function hideLoader() {
        if (hidden) return;

        hidden = true;
        overlay.classList.add("is-hiding");
        resolveReady();
        window.setTimeout(() => overlay.remove(), LOADER_FADE_MS + 100);
    }

    function afterLoad() {
        const wait = Math.max(0, LOADER_MIN_MS - (performance.now() - startedAt));
        window.setTimeout(hideLoader, wait);
    }

    if (document.readyState === "complete") {
        afterLoad();
    } else {
        window.addEventListener("load", afterLoad, { once: true });
    }

    window.setTimeout(hideLoader, LOADER_MAX_MS);
})();


/* ===== ГЛАВНАЯ ВСЕГДА ОТКРЫВАЕТСЯ СВЕРХУ ===== */

if (document.querySelector(".work-grid")) {
    if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
    }

    window.scrollTo(0, 0);
}


/* ===== МОБИЛЬНОЕ МЕНЮ ===== */

const menuButton = document.querySelector(".menu-button");
const siteMenu = document.querySelector(".site-menu");
const desktopQuery = window.matchMedia("(min-width: 700px)");

let savedScrollY = 0;

function setMenu(open) {
    if (!menuButton || !siteMenu) return;
    if (open === siteMenu.classList.contains("is-open")) return;

    siteMenu.classList.toggle("is-open", open);

    if (open) {
        // Запоминаем положение страницы и фиксируем её на месте
        savedScrollY = window.scrollY;
        document.body.style.top = `-${savedScrollY}px`;
        document.documentElement.classList.add("menu-open");
        document.body.classList.add("menu-open");
    } else {
        document.documentElement.classList.remove("menu-open");
        document.body.classList.remove("menu-open");
        document.body.style.top = "";

        // Возвращаемся на прежнее место мгновенно, без плавной прокрутки
        const root = document.documentElement;
        root.style.scrollBehavior = "auto";
        window.scrollTo(0, savedScrollY);
        root.style.scrollBehavior = "";
    }

    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

if (menuButton && siteMenu) {
    // Видимость закрытого меню на телефоне полностью решает CSS (visibility),
    // поэтому aria-hidden не нужен
    siteMenu.removeAttribute("aria-hidden");

    menuButton.addEventListener("click", () => {
        setMenu(!siteMenu.classList.contains("is-open"));
    });

    // Ссылка на текущую страницу: закрываем меню (например, work на главной)
    const normalize = path => path.replace(/index\.html$/, "");

    siteMenu.addEventListener("click", event => {
        const link = event.target.closest("a");

        if (link && normalize(link.pathname) === normalize(location.pathname)) {
            setMenu(false);
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && siteMenu.classList.contains("is-open")) {
            setMenu(false);
            menuButton.focus();
        }
    });

    // Окно стало широким: убираем блокировку страницы
    desktopQuery.addEventListener("change", event => {
        if (event.matches) setMenu(false);
    });

    // Возврат кнопкой «назад»: страница могла вернуться с открытым меню
    window.addEventListener("pageshow", event => {
        if (event.persisted) setMenu(false);
    });
}


/* ===== ПЛАВНОЕ ПОЯВЛЕНИЕ КАРТИНОК И ВИДЕО В <main> =====
   Картинка проявляется, когда выполнены все условия:
   1) она загрузилась, 2) она доехала до экрана при прокрутке,
   3) экран загрузки уже ушёл. */

function showMedia(media) {
    if (media.dataset.fadeHandled === "true") return;

    media.dataset.fadeHandled = "true";
    media.classList.remove("media-pending");
    media.classList.add("media-loaded");

    // Видео играет уже во время анимации появления
    if (media.tagName === "VIDEO" && !media.classList.contains("comic-intro")) {
        media.muted = true;
        if (media.classList.contains("emerge")) media.currentTime = 0;
        media.play().catch(() => {});
    }
}

function tryShow(media) {
    if (media.dataset.ready === "true" && media.dataset.inView === "true") {
        siteReady.then(() => showMedia(media));
    }
}

function giveUp(media) {
    media.dataset.fadeHandled = "true";
    media.classList.remove("media-pending");
}

const viewObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;

            entry.target.dataset.inView = "true";
            viewObserver.unobserve(entry.target);
            tryShow(entry.target);
        });
    }, { rootMargin: "0px 0px -8% 0px" })
    : null;

function prepareMedia(media) {
    if (media.dataset.fadeHandled === "true") return;

    const isImage = media.tagName === "IMG";

    // Картинка уже не загрузится: показываем как есть
    if (isImage && media.complete && media.naturalWidth === 0 && media.getAttribute("loading") !== "lazy") {
        giveUp(media);
        return;
    }

    media.classList.add("media-pending");

    const markReady = () => {
        media.dataset.ready = "true";
        tryShow(media);
    };

    const isReady = isImage
        ? media.complete && media.naturalWidth > 0
        : media.readyState >= 2;

    if (isReady) {
        markReady();
    } else {
        media.addEventListener(isImage ? "load" : "loadeddata", markReady, { once: true });
        media.addEventListener("error", () => giveUp(media), { once: true });

        // Запасной вариант: видео не должно оставаться невидимым,
        // если телефон не подгружает его заранее
        if (!isImage) {
            window.setTimeout(markReady, 3000);
        }
    }

    if (viewObserver) {
        viewObserver.observe(media);
    } else {
        media.dataset.inView = "true";
        tryShow(media);
    }
}

document
    .querySelectorAll("main img:not([data-no-fade]), main video:not([data-no-fade])")
    .forEach(prepareMedia);


/* ===== ЗАЦИКЛЕННЫЕ ВИДЕО (как гифки) =====
   Все видео, кроме превью комикса, играют по кругу и никогда не стоят.
   Не полагаемся на один атрибут loop: несколько независимых механизмов
   перезапускают видео, если оно закончилось, зависло или его поставили на паузу. */

const loopVideos = Array.from(document.querySelectorAll("main video:not(.comic-intro)"));

function playVideo(video) {
    const promise = video.play();

    if (promise && promise.catch) promise.catch(() => {});
}

function restartVideo(video) {
    try {
        video.currentTime = 0;
    } catch (error) {}

    playVideo(video);
}

loopVideos.forEach(video => {
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute("loop", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.preload = "auto";

    video.dataset.lastTime = "0";
    video.dataset.lastCheck = String(Date.now());

    // 1) Дошло до конца
    video.addEventListener("ended", () => restartVideo(video));

    // 2) Почти дошло до конца: прыгаем в начало сами, не дожидаясь «ended»
    video.addEventListener("timeupdate", () => {
        if (video.duration && video.currentTime >= video.duration - 0.08) {
            restartVideo(video);
        }
    });

    // 3) Кто-то поставил на паузу (браузер, энергосбережение): возобновляем
    video.addEventListener("pause", () => {
        if (!document.hidden) window.setTimeout(() => playVideo(video), 100);
    });

    video.addEventListener("stalled", () => playVideo(video));
    video.addEventListener("suspend", () => playVideo(video));
    video.addEventListener("canplay", () => playVideo(video));
});

// Сторож: раз в полсекунды проверяет, что каждое видео действительно идёт
window.setInterval(() => {
    if (document.hidden) return;

    loopVideos.forEach(video => {
        if (video.ended) {
            restartVideo(video);
            return;
        }

        if (video.paused) {
            playVideo(video);
            return;
        }

        // Играет «на словах», а кадр не меняется больше 1,5 секунд: перезапускаем
        const now = Date.now();
        const last = Number(video.dataset.lastTime);

        if (Math.abs(video.currentTime - last) > 0.01) {
            video.dataset.lastTime = String(video.currentTime);
            video.dataset.lastCheck = String(now);
        } else if (now - Number(video.dataset.lastCheck) > 1500 && video.readyState >= 2) {
            video.dataset.lastCheck = String(now);
            restartVideo(video);
        }
    });
}, 500);

function resumeVideos() {
    loopVideos.forEach(video => {
        if (video.paused) playVideo(video);
    });
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) resumeVideos();
});

window.addEventListener("pageshow", resumeVideos);

// Режим энергосбережения iOS запрещает автоплей до первого касания
["touchstart", "click", "scroll", "mousemove"].forEach(type => {
    window.addEventListener(type, resumeVideos, { once: true, passive: true });
});


/* ===== НАЗВАНИЯ РАБОТ КУРСИВОМ =====
   Названия из списка ниже оборачиваются в <em class="work-title"> прямо в текстах страниц
   (описания проектов, about, READ). Новое название: допиши его в список. */

const WORK_TITLES = [
    "Mirkir Illustrations",
    "Mirkir Cubes",
    "Vacation House Interior",
    "Brain Generator",
    "MAD ARTIST™",
    "MAD Artist",
    "Ps Shortcuts",
    "FromPMtoYOU",
    "At Night",
    "The Dump",
    "Entropia",
    "Mirkirs",
    "Mirkir",
    "Claim"
];

function italicizeTitles() {
    const alternatives = WORK_TITLES
        .slice()
        .sort((a, b) => b.length - a.length)
        .map(title => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|");

    const pattern = new RegExp("(^|[^A-Za-z0-9_])(" + alternatives + ")(?![A-Za-z0-9_])", "g");

    document
        .querySelectorAll(".sheet-copy, .page-copy, .project-description, .reader-note, .reader-end, .reader-switch")
        .forEach(block => {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            const nodes = [];
            let node;

            while ((node = walker.nextNode())) {
                nodes.push(node);
            }

            nodes.forEach(textNode => {
                if (textNode.parentElement.closest("em, i")) return;

                const text = textNode.nodeValue;
                const fragment = document.createDocumentFragment();
                let last = 0;
                let found = false;
                let match;

                pattern.lastIndex = 0;

                while ((match = pattern.exec(text))) {
                    const start = match.index + match[1].length;
                    const em = document.createElement("em");

                    found = true;
                    fragment.appendChild(document.createTextNode(text.slice(last, start)));
                    em.className = "work-title";
                    em.textContent = match[2];
                    fragment.appendChild(em);
                    last = start + match[2].length;
                }

                if (!found) return;

                fragment.appendChild(document.createTextNode(text.slice(last)));
                textNode.replaceWith(fragment);
            });
        });
}


/* ===== АНГЛИЙСКАЯ ТИПОГРАФИКА: ЗАЩИТА ОТ ВИСЯЧИХ ПРЕДЛОГОВ =====
   Короткое слово (и знак &) склеивается неразрывным пробелом со следующим словом,
   поэтому не остаётся висеть в конце строки. */

function fixEnglishWidows() {
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode(node) {
                const parent = node.parentElement;

                if (!parent || !node.nodeValue.trim()) {
                    return NodeFilter.FILTER_REJECT;
                }

                if (
                    parent.closest(
                        "script, style, noscript, textarea, input, button, .site-menu, .loader"
                    )
                ) {
                    return NodeFilter.FILTER_REJECT;
                }

                return NodeFilter.FILTER_ACCEPT;
            }
        }
    );

    const textNodes = [];
    let node;

    while ((node = walker.nextNode())) {
        textNodes.push(node);
    }

    textNodes.forEach(textNode => {
        textNode.nodeValue = textNode.nodeValue.replace(
            /(^|\s)(a|an|the|of|in|on|at|to|for|by|up|as|or|is|and|nor|with|from|into|via|&|в|во|и|а|с|со|к|ко|у|о|об|на|не|но|по|за|из|от|до|для|при|без|над|под) +(?=\S)/gi,
            (match, prefix, word) => prefix + word + " "
        );
    });
}

italicizeTitles();
fixEnglishWidows();


/* ===== АНИМАЦИЯ НАБОРА ТЕКСТА =====
   Работает на блоках с атрибутом data-typewriter.
   Буквы заранее стоят на своих местах (невидимые) и мягко проявляются одна за другой
   в ровном темпе. Каретка лежит поверх текста и ничего не сдвигает.
   Клик или тап по тексту (кроме ссылок) показывает его целиком.
   Начинает печатать, когда экран загрузки ушёл и шрифт загрузился. */

const TYPE_START_MS = 400;         // пауза перед первой буквой
const TYPE_CHAR_MS = 32;           // ровный темп: столько на каждую букву
const TYPE_PAUSE_MS = 160;         // пауза после точки и запятой
const TYPE_MAX_TOTAL_MS = 9000;    // длинный текст ускоряется, чтобы набор шёл не дольше этого
const TYPE_FONT_WAIT_MS = 1500;    // дольше этого шрифт не ждём

// Если шрифт подменится во время набора, строки перескочат, поэтому ждём его заранее
const fontsReady = document.fonts
    ? Promise.race([
        document.fonts.ready,
        new Promise(resolve => window.setTimeout(resolve, TYPE_FONT_WAIT_MS))
    ])
    : Promise.resolve();

function typewriter(block) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let node;

    while ((node = walker.nextNode())) {
        textNodes.push(node);
    }

    const chars = [];

    textNodes.forEach(textNode => {
        // Схлопываем обычные пробелы и переносы из HTML, неразрывные пробелы не трогаем
        const text = textNode.nodeValue.replace(/[ \t\n\r]+/g, " ");

        if (!text.trim()) return;

        const fragment = document.createDocumentFragment();

        for (const char of text) {
            const span = document.createElement("span");
            span.className = "tw-char";
            span.textContent = char;
            span.style.setProperty("--ink-a", (0.86 + Math.random() * 0.14).toFixed(2));
            fragment.appendChild(span);
            chars.push(span);
        }

        textNode.replaceWith(fragment);
    });

    if (!chars.length) return;

    // Пока текст набирается, на блоке висит класс is-typing
    // (по нему CSS прячет ссылки в конце страниц READ)
    block.classList.add("is-typing");

    // Расписание: на какой миллисекунде появляется каждая буква
    const schedule = [];
    let total = 0;

    chars.forEach(char => {
        schedule.push(total);
        total += TYPE_CHAR_MS + (/[.,]/.test(char.textContent) ? TYPE_PAUSE_MS : 0);
    });

    const speed = Math.max(1, total / TYPE_MAX_TOTAL_MS);

    const caret = document.createElement("span");
    caret.className = "caret";
    caret.setAttribute("aria-hidden", "true");

    let index = 0;
    let elapsed = 0;
    let lastFrame = 0;
    let frame = 0;
    let finished = false;

    // Показываем весь текст сразу (по клику или когда набор закончился)
    function finish() {
        if (finished) return;

        finished = true;
        window.cancelAnimationFrame(frame);
        chars.forEach(char => char.classList.add("is-typed"));
        caret.remove();
        block.classList.remove("is-typing");
    }

    // Каретка встаёт сразу после последней напечатанной буквы
    function moveCaret() {
        const char = chars[index - 1];

        caret.style.height = char.offsetHeight + "px";
        caret.style.transform =
            `translate(${char.offsetLeft + char.offsetWidth}px, ${char.offsetTop}px)`;
    }

    function step(now) {
        if (finished) return;

        // Вкладка была в фоне или страница подвисла: продолжаем с того же места, а не рывком
        elapsed += Math.min(now - (lastFrame || now), 50) * speed;
        lastFrame = now;

        const before = index;

        while (index < chars.length && schedule[index] <= elapsed) {
            chars[index].classList.add("is-typed");
            index++;
        }

        if (index >= chars.length) {
            finish();
            return;
        }

        if (index !== before) moveCaret();

        frame = window.requestAnimationFrame(step);
    }

    // Клик или тап по тексту разворачивает его целиком; ссылки работают как обычно
    block.addEventListener("click", event => {
        if (event.target.closest("a")) return;
        finish();
    });

    function run() {
        Promise.all([siteReady, fontsReady]).then(() => {
            window.setTimeout(() => {
                if (finished) return;
                block.appendChild(caret);
                frame = window.requestAnimationFrame(step);
            }, TYPE_START_MS);
        });
    }

    // data-typewriter="scroll": набор начинается, когда до текста долистали
    if (block.dataset.typewriter === "scroll" && "IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                run();
            }
        }, { threshold: 0.2 });

        observer.observe(block);
    } else {
        run();
    }
}

if (!reduceMotion) {
    document.querySelectorAll("[data-typewriter]").forEach(typewriter);
}


/* ===== AT NIGHT: ВИДЕО-ПРЕВЬЮ, ЗАТЕМ ЛИСТАЕМЫЙ КОМИКС ===== */

document.querySelectorAll("[data-comic]").forEach(stage => {
    const intro = stage.querySelector(".comic-intro");
    const pages = Array.from(stage.querySelectorAll(".comic-pages img"));
    const prev = stage.querySelector(".comic-prev");
    const next = stage.querySelector(".comic-next");
    const count = stage.parentElement.querySelector(".comic-count");

    if (!pages.length) return;

    let index = 0;
    let reading = false;

    function show(newIndex) {
        index = Math.max(0, Math.min(pages.length - 1, newIndex));

        pages.forEach((page, i) => page.classList.toggle("is-current", i === index));

        if (prev) prev.disabled = index === 0;
        if (next) next.disabled = index === pages.length - 1;
        if (count) count.textContent = `${index + 1} / ${pages.length}`;
    }

    // Видео исчезает, на его месте появляется комикс
    function startReading() {
        if (reading) return;

        reading = true;
        stage.classList.add("is-reading");
        if (count) count.classList.add("is-visible");
        if (intro) intro.pause();
    }

    show(0);

    if (!intro || reduceMotion) {
        startReading();
    } else {
        intro.addEventListener("ended", startReading);
        intro.addEventListener("click", startReading);      // клик пропускает видео
        intro.addEventListener("error", startReading);

        const source = intro.querySelector("source");
        if (source) source.addEventListener("error", startReading);

        // Видео не запустилось (например, режим энергосбережения): сразу показываем комикс.
        // Ждём экран загрузки, чтобы не пропустить превью под ним.
        siteReady.then(() => {
            window.setTimeout(() => {
                if (intro.paused && intro.currentTime === 0) startReading();
            }, 4000);
        });
    }

    if (prev) prev.addEventListener("click", () => show(index - 1));
    if (next) next.addEventListener("click", () => show(index + 1));

    document.addEventListener("keydown", event => {
        if (!reading) return;
        if (event.key === "ArrowLeft") show(index - 1);
        if (event.key === "ArrowRight") show(index + 1);
    });

    // Свайп на телефоне
    let touchX = null;

    stage.addEventListener("touchstart", event => {
        touchX = event.changedTouches[0].clientX;
    }, { passive: true });

    stage.addEventListener("touchend", event => {
        if (touchX === null || !reading) return;

        const delta = event.changedTouches[0].clientX - touchX;
        touchX = null;

        if (Math.abs(delta) > 40) {
            show(index + (delta < 0 ? 1 : -1));
            event.preventDefault();   // свайп не должен ещё и сработать как клик
        }
    });
});


/* ===== СМЕНА СВЕТЛОЙ И ТЁМНОЙ ТЕМЫ =====
   Переходы между страницами одной темы мгновенные, без затухания.
   Если следующая страница другой темы, текущая сначала сама меняет тему:
   фон плавно белеет или чернеет, лого, печать и меню перекрашиваются,
   содержимое гаснет. Потом открывается новая страница, уже в тех же цветах. */

const THEME_MS = 1100;   // длительность смены темы
const DARK_PAGES = /(cubes|mirkir|mirkir-illustrations|mirkirs|at-night-read|at-night-read-rus|the-dump-read)\.html$/;
const thisPageIsDark = document.body.classList.contains("theme-dark");
const normalizePath = path => path.replace(/index\.html$/, "");

let themeSwitching = false;

function resetThemeSwitch() {
    themeSwitching = false;
    document.documentElement.classList.remove("theme-changing", "invert-brand");
    document.body.classList.toggle("theme-dark", thisPageIsDark);
}

document.addEventListener("click", event => {
    if (themeSwitching || reduceMotion) return;
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target.closest("a[href]");

    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;

    const url = new URL(link.href, location.href);

    if (url.protocol !== location.protocol || url.host !== location.host) return;

    // Та же страница (например, work на главной): пусть браузер сам прокрутит
    if (normalizePath(url.pathname) === normalizePath(location.pathname) && url.search === location.search) return;

    const toDark = DARK_PAGES.test(url.pathname);

    // Тема не меняется: обычный мгновенный переход
    if (toDark === thisPageIsDark) return;

    event.preventDefault();
    themeSwitching = true;

    const root = document.documentElement;

    root.style.setProperty("--theme-ms", THEME_MS + "ms");
    root.classList.add("theme-changing");
    void document.body.offsetHeight;   // фиксируем начальное состояние перед анимацией

    root.classList.add("invert-brand");
    document.body.classList.toggle("theme-dark", toDark);

    window.setTimeout(() => {
        location.href = url.href;
    }, THEME_MS + 150);
});

// Возврат кнопкой «назад» из кэша браузера: страница могла остаться в середине смены темы
window.addEventListener("pageshow", event => {
    if (event.persisted) resetThemeSwitch();
});


/* ===== SERVICE WORKER ===== */

if ("serviceWorker" in navigator && SCRIPT_URL) {
    window.addEventListener("load", () => {
        // sw.js лежит рядом с script.js, поэтому путь не зависит от адреса сайта
        const swUrl = new URL("sw.js", SCRIPT_URL).href;

        navigator.serviceWorker.register(swUrl).catch(error => {
            console.error("Service Worker registration failed:", error);
        });
    });
}