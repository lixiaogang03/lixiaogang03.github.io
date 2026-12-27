/*!
 * blog-features.js
 * Custom blog features: theme toggle / native search / code block enhancement / reading progress / mobile TOC / post like / back-to-top
 * Extracted from _includes/footer.html inline scripts for browser caching.
 */
(function () {
    'use strict';

    var CONFIG = window.__BLOG__ || { baseurl: '', version: '' };

    function ready(fn) {
        if (document.readyState !== 'loading') {
            fn();
        } else {
            document.addEventListener('DOMContentLoaded', fn);
        }
    }

    /* ===== 主题切换（浅色 / 深色，联动 Giscus 与系统偏好） ===== */
    ready(function () {
        var toggle = document.getElementById('theme-toggle');
        var root = document.documentElement;
        var THEME_KEY = 'blog-theme';
        var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

        function getTheme() {
            return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        }

        function syncGiscus(theme) {
            var iframe = document.querySelector('iframe.giscus-frame');
            if (!iframe || !iframe.contentWindow) return;
            iframe.contentWindow.postMessage({
                giscus: {
                    setConfig: {
                        theme: theme === 'dark' ? 'dark_dimmed' : 'light'
                    }
                }
            }, 'https://giscus.app');
        }

        function applyTheme(theme) {
            var isDark = theme === 'dark';
            root.setAttribute('data-theme', theme);
            var meta = document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', isDark ? '#0d1117' : '#007a94');
            if (toggle) {
                var icon = toggle.querySelector('i');
                if (icon) {
                    icon.className = isDark ? 'fa fa-sun-o' : 'fa fa-moon-o';
                }
                toggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
                var label = isDark ? '切换为浅色主题' : '切换为深色主题';
                toggle.setAttribute('aria-label', label);
                toggle.setAttribute('title', label);
            }
            syncGiscus(theme);
        }

        applyTheme(getTheme());

        if (toggle) {
            toggle.addEventListener('click', function (e) {
                e.preventDefault();
                var next = getTheme() === 'dark' ? 'light' : 'dark';
                try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
                applyTheme(next);
            });
        }

        if (media) {
            var onSystemChange = function (e) {
                try {
                    var stored = localStorage.getItem(THEME_KEY);
                    if (stored === 'dark' || stored === 'light') return;
                } catch (err) { /* ignore */ }
                applyTheme(e.matches ? 'dark' : 'light');
            };
            if (typeof media.addEventListener === 'function') {
                media.addEventListener('change', onSystemChange);
            } else if (typeof media.addListener === 'function') {
                media.addListener(onSystemChange);
            }
        }
    });

    /* ===== Native Search 搜索功能（多关键词 AND / 相关性排序 / 高亮 / 键盘导航） ===== */
    ready(function () {
        var searchIcon = document.getElementById('search-icon');
        var searchOverlay = document.getElementById('search-overlay');
        var searchClose = document.getElementById('search-close');
        var searchInput = document.getElementById('search-input');
        var resultsContainer = document.getElementById('results-container');
        var searchStatus = document.getElementById('search-status');

        if (!searchIcon || !searchOverlay || !searchClose || !searchInput || !resultsContainer) return;

        var MAX_RESULTS = 50;
        var indexData = null;
        var indexPromise = null;
        var activeIndex = -1;
        var resultNodes = [];

        function escapeHtml(str) {
            return String(str || '').replace(/[&<>"']/g, function (ch) {
                if (ch === '&') return '&amp;';
                if (ch === '<') return '&lt;';
                if (ch === '>') return '&gt;';
                if (ch === '"') return '&quot;';
                return '&#39;';
            });
        }

        function escapeRegExp(str) {
            return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }

        function highlightText(text, terms) {
            var safe = escapeHtml(text);
            if (!terms.length) return safe;
            var pattern = terms
                .slice()
                .sort(function (a, b) { return b.length - a.length; })
                .map(function (t) { return escapeRegExp(escapeHtml(t)); })
                .join('|');
            if (!pattern) return safe;
            try {
                return safe.replace(new RegExp('(' + pattern + ')', 'gi'), '<mark>$1</mark>');
            } catch (e) {
                return safe;
            }
        }

        function setStatus(text) {
            if (searchStatus) searchStatus.textContent = text;
        }

        function renderEmptyHint() {
            activeIndex = -1;
            resultNodes = [];
            setStatus('快捷键：↑↓ 选择 · Enter 打开 · Esc 关闭');
            resultsContainer.innerHTML =
                '<div class="search-empty-hint">' +
                '<p>输入关键词搜索全部文章（支持空格分隔多个词，如 <code>rk3588 ubuntu</code>、<code>ros2 slam</code>）</p>' +
                '</div>';
        }

        function loadIndex() {
            if (indexData) return Promise.resolve(indexData);
            if (indexPromise) return indexPromise;
            setStatus('正在加载文章索引...');
            indexPromise = fetch(CONFIG.baseurl + '/search.json?v=' + CONFIG.version)
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (data) {
                    indexData = Array.isArray(data) ? data : [];
                    return indexData;
                })
                .catch(function (err) {
                    indexPromise = null;
                    setStatus('搜索索引加载失败，请稍后重试');
                    console.error('Search index load failed:', err);
                    return null;
                });
            return indexPromise;
        }

        function updateSelection(nextIdx) {
            if (!resultNodes.length) {
                activeIndex = -1;
                return;
            }
            if (nextIdx < 0) nextIdx = resultNodes.length - 1;
            if (nextIdx >= resultNodes.length) nextIdx = 0;
            resultNodes.forEach(function (el, i) {
                el.classList.toggle('is-selected', i === nextIdx);
            });
            activeIndex = nextIdx;
            var target = resultNodes[activeIndex];
            if (target && typeof target.scrollIntoView === 'function') {
                target.scrollIntoView({ block: 'nearest' });
            }
        }

        function runSearch(query) {
            var trimmed = (query || '').trim();
            if (!trimmed) {
                renderEmptyHint();
                return;
            }
            if (!indexData) {
                loadIndex().then(function (data) {
                    if (data && searchOverlay.style.display === 'flex') {
                        runSearch(searchInput.value);
                    }
                });
                return;
            }

            var terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
            var matches = [];

            for (var i = 0; i < indexData.length; i++) {
                var item = indexData[i];
                var title = String(item.title || '');
                var tags = String(item.tags || '');
                var desc = String(item.description || '');
                var series = String(item.series || '');
                var titleL = title.toLowerCase();
                var tagsL = tags.toLowerCase();
                var descL = desc.toLowerCase();
                var seriesL = series.toLowerCase();

                var score = 0;
                var allHit = true;
                for (var t = 0; t < terms.length; t++) {
                    var term = terms[t];
                    var hit = false;
                    if (titleL.indexOf(term) !== -1) {
                        score += (titleL.indexOf(term) === 0 ? 12 : 8);
                        hit = true;
                    }
                    if (tagsL.indexOf(term) !== -1) {
                        score += 5;
                        hit = true;
                    }
                    if (seriesL.indexOf(term) !== -1) {
                        score += 3;
                        hit = true;
                    }
                    if (descL.indexOf(term) !== -1) {
                        score += 2;
                        hit = true;
                    }
                    if (!hit) {
                        allHit = false;
                        break;
                    }
                }
                if (allHit) {
                    matches.push({ item: item, score: score });
                }
            }

            matches.sort(function (a, b) {
                if (b.score !== a.score) return b.score - a.score;
                return String(b.item.date || '').localeCompare(String(a.item.date || ''));
            });

            var total = matches.length;
            if (total === 0) {
                activeIndex = -1;
                resultNodes = [];
                setStatus('未找到匹配结果');
                resultsContainer.innerHTML =
                    '<div class="search-no-results">' +
                    '<i class="fa fa-search"></i>' +
                    '<p>没有找到包含 “' + escapeHtml(trimmed) + '” 的文章</p>' +
                    '<p>试试缩短或更换关键词</p>' +
                    '</div>';
                return;
            }

            var shown = matches.slice(0, MAX_RESULTS);
            setStatus('找到 ' + total + ' 篇文章' + (total > MAX_RESULTS ? '（显示前 ' + MAX_RESULTS + ' 篇）' : '') + ' · ↑↓ 选择 · Enter 打开');

            var html = shown.map(function (m) {
                var p = m.item;
                var tagHtml = '';
                if (p.tags) {
                    tagHtml = String(p.tags).split(',').map(function (tg) {
                        var v = tg.trim();
                        return v ? '<span class="tag">' + highlightText(v, terms) + '</span>' : '';
                    }).join('');
                }
                return (
                    '<div class="search-result">' +
                    '<a href="' + escapeHtml(p.url) + '">' +
                    '<div class="search-result-title">' + highlightText(p.title, terms) + '</div>' +
                    (p.description ? '<div class="search-result-content">' + highlightText(p.description, terms) + '</div>' : '') +
                    '<div class="search-result-date"><i class="fa fa-calendar"></i> ' + escapeHtml(p.date) + '</div>' +
                    (tagHtml ? '<div class="search-result-tags">' + tagHtml + '</div>' : '') +
                    '</a>' +
                    '</div>'
                );
            }).join('');

            resultsContainer.innerHTML = html;
            resultNodes = Array.prototype.slice.call(resultsContainer.querySelectorAll('.search-result'));
            activeIndex = -1;
            if (resultNodes.length > 0) updateSelection(0);
        }

        function openSearch() {
            searchOverlay.style.display = 'flex';
            searchInput.focus();
            document.body.style.overflow = 'hidden';
            if (!searchInput.value.trim()) {
                renderEmptyHint();
            }
            loadIndex().then(function (data) {
                if (data && searchOverlay.style.display === 'flex' && searchInput.value.trim()) {
                    runSearch(searchInput.value);
                }
            });
        }

        function closeSearch() {
            searchOverlay.style.display = 'none';
            searchInput.value = '';
            resultsContainer.innerHTML = '';
            setStatus('');
            activeIndex = -1;
            resultNodes = [];
            document.body.style.overflow = '';
        }

        searchIcon.addEventListener('click', function (e) {
            e.preventDefault();
            openSearch();
        });

        searchClose.addEventListener('click', closeSearch);

        searchOverlay.addEventListener('click', function (e) {
            if (e.target === searchOverlay) closeSearch();
        });

        searchInput.addEventListener('input', function () {
            runSearch(searchInput.value);
        });

        searchInput.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') {
                if (resultNodes.length) {
                    e.preventDefault();
                    updateSelection(activeIndex + 1);
                }
            } else if (e.key === 'ArrowUp') {
                if (resultNodes.length) {
                    e.preventDefault();
                    updateSelection(activeIndex - 1);
                }
            } else if (e.key === 'Enter') {
                if (resultNodes.length && activeIndex >= 0 && resultNodes[activeIndex]) {
                    var link = resultNodes[activeIndex].querySelector('a');
                    if (link) {
                        e.preventDefault();
                        window.location.href = link.getAttribute('href');
                    }
                }
            }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && searchOverlay.style.display === 'flex') {
                closeSearch();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                openSearch();
                return;
            }
            // 按 / 快速打开搜索（不在输入框、文本域或可编辑元素内）
            if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                var target = e.target;
                var tag = target && target.tagName ? target.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
                if (searchOverlay.style.display === 'flex') return;
                e.preventDefault();
                openSearch();
            }
        });
    });

    /* ===== 代码块优化（语言标识 + 复制按钮） ===== */
    ready(function () {
        // 语言映射表
        var languageMap = {
            'language-javascript': 'JavaScript',
            'language-js': 'JavaScript',
            'language-typescript': 'TypeScript',
            'language-ts': 'TypeScript',
            'language-python': 'Python',
            'language-py': 'Python',
            'language-java': 'Java',
            'language-c': 'C',
            'language-cpp': 'C++',
            'language-csharp': 'C#',
            'language-php': 'PHP',
            'language-ruby': 'Ruby',
            'language-go': 'Go',
            'language-rust': 'Rust',
            'language-swift': 'Swift',
            'language-kotlin': 'Kotlin',
            'language-html': 'HTML',
            'language-xml': 'XML',
            'language-css': 'CSS',
            'language-scss': 'SCSS',
            'language-sass': 'Sass',
            'language-less': 'Less',
            'language-json': 'JSON',
            'language-yaml': 'YAML',
            'language-yml': 'YAML',
            'language-markdown': 'Markdown',
            'language-md': 'Markdown',
            'language-bash': 'Bash',
            'language-sh': 'Shell',
            'language-shell': 'Shell',
            'language-sql': 'SQL',
            'language-r': 'R',
            'language-matlab': 'MATLAB',
            'language-diff': 'Diff',
            'language-plaintext': 'Text',
            'language-text': 'Text',
            'language-txt': 'Text',
            'language-dts': 'DTS',
            'language-devicetree': 'DTS',
            'language-makefile': 'Makefile',
            'language-make': 'Makefile',
            'language-cmake': 'CMake',
            'language-ini': 'INI',
            'language-toml': 'TOML',
            'language-dockerfile': 'Docker',
            'language-docker': 'Docker',
            'language-console': 'Console'
        };

        function detectLanguage(classStr) {
            if (!classStr) return '';
            var classes = classStr.split(/\s+/);
            for (var j = 0; j < classes.length; j++) {
                var cls = classes[j];
                if (languageMap[cls]) return languageMap[cls];
                if (cls.indexOf('highlight-source-') === 0) {
                    return cls.replace('highlight-source-', '').toUpperCase();
                }
                if (cls.indexOf('language-') === 0 && cls.length > 9) {
                    return cls.replace('language-', '').toUpperCase();
                }
            }
            return '';
        }

        // 查找所有代码块
        var codeBlocks = document.querySelectorAll('pre > code, div.highlight > pre');

        codeBlocks.forEach(function (codeBlock, index) {
            // 获取父元素
            var pre = codeBlock.tagName === 'PRE' ? codeBlock : codeBlock.parentElement;

            // 如果已经被包装过，跳过
            if (pre.parentElement.classList.contains('code-block-wrapper')) {
                return;
            }

            // 识别语言（Rouge 默认把 language-xxx 放在外层 div.highlighter-rouge 上）
            var codeElement = pre.querySelector('code') || codeBlock;
            var outerLangEl = pre.closest ? pre.closest('[class*="language-"]') : null;
            var language = detectLanguage(codeElement.className) ||
                (outerLangEl ? detectLanguage(outerLangEl.className) : '') ||
                'Code';

            // 创建包装容器
            var wrapper = document.createElement('div');
            wrapper.className = 'code-block-wrapper';

            // 创建头部
            var header = document.createElement('div');
            header.className = 'code-block-header';

            // 创建语言标识
            var langLabel = document.createElement('div');
            langLabel.className = 'code-language';
            langLabel.innerHTML = '<i class="fa fa-code"></i>' + language;

            // 创建操作按钮组（换行切换 + 复制代码）
            var actions = document.createElement('div');
            actions.className = 'code-block-actions';

            var wrapButton = document.createElement('button');
            wrapButton.type = 'button';
            wrapButton.className = 'wrap-code-button';
            wrapButton.setAttribute('aria-pressed', 'false');
            wrapButton.innerHTML = '<i class="fa fa-level-down"></i><span>换行</span>';
            wrapButton.addEventListener('click', function () {
                var wrapped = wrapper.classList.toggle('code-wrap');
                wrapButton.classList.toggle('active', wrapped);
                wrapButton.setAttribute('aria-pressed', wrapped ? 'true' : 'false');
                var label = wrapButton.querySelector('span');
                if (label) label.textContent = wrapped ? '取消换行' : '换行';
            });

            // 创建复制按钮
            var copyButton = document.createElement('button');
            copyButton.type = 'button';
            copyButton.className = 'copy-code-button';
            copyButton.innerHTML = '<i class="fa fa-copy"></i><span>复制代码</span>';
            copyButton.setAttribute('data-index', index);

            // 添加复制功能
            copyButton.addEventListener('click', function () {
                var code = codeElement.innerText || codeElement.textContent;

                // 使用现代 Clipboard API
                if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(code).then(function () {
                        showCopySuccess(copyButton);
                    }).catch(function (err) {
                        console.error('复制失败:', err);
                        fallbackCopy(code, copyButton);
                    });
                } else {
                    // 降级方案
                    fallbackCopy(code, copyButton);
                }
            });

            // 组装元素
            actions.appendChild(wrapButton);
            actions.appendChild(copyButton);
            header.appendChild(langLabel);
            header.appendChild(actions);

            // 在原位置插入包装容器
            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(header);
            wrapper.appendChild(pre);

            // 长代码/日志默认折叠，避免整页被大段日志刷屏
            var lineCount = (codeElement.textContent || '').split('\n').length;
            if (lineCount > 60) {
                wrapper.classList.add('code-collapsible', 'collapsed');
                var toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.className = 'code-collapse-toggle';
                var collapsedText = '展开全部（共 ' + lineCount + ' 行）';
                toggle.textContent = collapsedText;
                toggle.addEventListener('click', function () {
                    var collapsed = wrapper.classList.toggle('collapsed');
                    toggle.textContent = collapsed ? collapsedText : '收起代码';
                });
                wrapper.appendChild(toggle);
            }
        });

        // 显示复制成功状态
        function showCopySuccess(button) {
            var originalHTML = button.innerHTML;
            button.innerHTML = '<i class="fa fa-check"></i><span>已复制!</span>';
            button.classList.add('copied');

            setTimeout(function () {
                button.innerHTML = originalHTML;
                button.classList.remove('copied');
            }, 2000);
        }

        // 降级复制方案
        function fallbackCopy(text, button) {
            var textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();

            try {
                var successful = document.execCommand('copy');
                if (successful) {
                    showCopySuccess(button);
                } else {
                    alert('复制失败，请手动复制');
                }
            } catch (err) {
                console.error('复制失败:', err);
                alert('复制失败，请手动复制');
            }

            document.body.removeChild(textarea);
        }
    });

    /* ===== 点赞功能 ===== */
    ready(function () {
        var likeButton = document.getElementById('like-button');
        var likeCount = document.getElementById('like-count');

        if (!likeButton || !likeCount) return;

        // 全局计数服务 (countapi: hit +1 / get 读取, 无需注册)
        var API_BASE = 'https://countapi.mileshilliard.com/api/v1';
        var REQUEST_TIMEOUT = 8000;                           // 该服务偶发无响应, 不设超时会让按钮永久卡在加载态
        var postUrl = likeButton.getAttribute('data-post-url');
        var likeKey = 'post_like_' + postUrl;                 // 本机是否已点赞
        var legacyCountKey = 'post_like_count_' + postUrl;    // 旧版本本地计数(清理用)
        var cachedCountKey = 'post_like_cached_' + postUrl;   // 最近一次全局计数(离线兜底显示)
        var apiKey = 'lxgblog_like_' + hashKey(postUrl);
        var likePending = false;
        var shownCount = null;                                // 当前显示的数字, 未知时为 null
        var countSettled = false;                             // 是否已拿到服务端权威数字
        var likeText = likeButton.querySelector('.like-text');

        // djb2 哈希: 把文章 URL 转为 URL 安全的唯一 key
        function hashKey(str) {
            var h = 5381, i = str.length;
            while (i) { h = (h * 33) ^ str.charCodeAt(--i); }
            return (h >>> 0).toString(36);
        }

        // 带超时的请求: fetch 自身无超时, 服务不响应时会一直挂起
        function apiFetch(path) {
            var controller = typeof AbortController === 'function' ? new AbortController() : null;
            var timer = setTimeout(function () { if (controller) controller.abort(); }, REQUEST_TIMEOUT);
            return fetch(API_BASE + path, {
                cache: 'no-store',
                signal: controller ? controller.signal : undefined
            }).then(function (r) {
                if (!r.ok) {
                    var err = new Error('HTTP ' + r.status);
                    err.status = r.status;
                    throw err;
                }
                return r.json();
            }).finally(function () { clearTimeout(timer); });
        }

        // 超时的请求可能已在服务端计数, 重试会重复计数; 404 表示尚无计数记录, 无需重试
        function apiFetchRetry(path, retriesLeft) {
            return apiFetch(path).catch(function (err) {
                if (err && (err.name === 'AbortError' || err.status === 404)) throw err;
                if (retriesLeft <= 0) throw err;
                return new Promise(function (resolve) { setTimeout(resolve, 600); })
                    .then(function () { return apiFetchRetry(path, retriesLeft - 1); });
            });
        }

        function setCount(n, opts) {
            shownCount = n;
            likeCount.textContent = n;
            if (opts && opts.optimistic) return;   // 乐观 +1 不写缓存, 避免下次访问显示未确认的数字
            try { localStorage.setItem(cachedCountKey, String(n)); } catch (e) { /* ignore */ }
        }

        function setLikedVisual(liked) {
            if (liked) {
                likeButton.classList.add('liked');
            } else {
                likeButton.classList.remove('liked');
            }
            if (likeText) likeText.textContent = liked ? '已喜欢' : '喜欢';
        }

        function markLiked() {
            try { localStorage.setItem(likeKey, 'true'); } catch (e) { /* ignore */ }
            setLikedVisual(true);
        }

        function playLikeAnimation() {
            likeButton.classList.add('animating');
            likeCount.classList.add('increment');
            createFloatingHearts();
            setTimeout(function () {
                likeButton.classList.remove('animating');
                likeCount.classList.remove('increment');
            }, 500);
        }

        // 读取服务端权威计数
        function loadCount() {
            return apiFetchRetry('/get/' + apiKey, 2)
                .then(function (data) {
                    if (data && data.value !== undefined) {
                        setCount(parseInt(data.value, 10) || 0);
                        countSettled = true;
                    }
                })
                .catch(function (err) {
                    if (err && err.status === 404) {
                        setCount(0);
                        countSettled = true;
                        return;
                    }
                    /* 服务不可用: 保留缓存值/占位符 */
                });
        }

        // 初始化点赞状态
        function initLikeStatus() {
            // 检查用户是否已点赞
            if (localStorage.getItem(likeKey) === 'true') setLikedVisual(true);

            // 有本机缓存就先显示, 没有则显示占位符: 凭空显示 0 会让同一个数字
            // 在不同浏览器/新访客眼里不一致
            var cached = localStorage.getItem(cachedCountKey);
            if (cached === null) {
                likeCount.textContent = '–';
            } else {
                setCount(parseInt(cached, 10) || 0);
            }

            // 清理旧版本遗留的本地计数
            try { localStorage.removeItem(legacyCountKey); } catch (e) { /* ignore */ }

            loadCount();

            // 读取失败(服务偶发不可用)时, 回到页面再补一次, 避免数字长期停在旧值
            document.addEventListener('visibilitychange', function () {
                if (!document.hidden && !countSettled) loadCount();
            });
        }

        // 点赞功能（单向: 全局计数 +1, 点过赞后不可取消, 保证全局计数准确）
        likeButton.addEventListener('click', function () {
            if (localStorage.getItem(likeKey) === 'true') {
                // 已点过赞: 仅重播心跳动画
                likeButton.classList.remove('liked');
                void likeButton.offsetWidth;
                likeButton.classList.add('liked');
                return;
            }

            if (likePending) return;
            likePending = true;
            likeButton.classList.add('loading');

            // 接口通常要 1~4 秒才返回, 先给出乐观反馈, 失败再回滚
            var baseCount = shownCount;
            setLikedVisual(true);
            if (baseCount !== null) setCount(baseCount + 1, { optimistic: true });
            playLikeAnimation();

            apiFetchRetry('/hit/' + apiKey, 1)
                .then(function (data) {
                    // 使用服务端返回的最新全局计数
                    var value = parseInt(data && data.value, 10);
                    setCount(isNaN(value) ? (baseCount === null ? 0 : baseCount + 1) : value);
                    markLiked();
                })
                .catch(function (err) {
                    // 计数失败: 回滚乐观状态, 不标记已点赞, 允许稍后重试
                    console.error('点赞失败:', err);
                    setLikedVisual(false);
                    if (baseCount !== null) setCount(baseCount);
                    if (likeText) {
                        likeText.textContent = '网络异常, 请重试';
                        setTimeout(function () {
                            if (!likeButton.classList.contains('liked')) likeText.textContent = '喜欢';
                        }, 2500);
                    }
                })
                .finally(function () {
                    likePending = false;
                    likeButton.classList.remove('loading');
                });
        });

        // 创建飘心动画
        function createFloatingHearts() {
            var hearts = ['❤️', '💖', '💕', '💗', '💓'];
            for (var i = 0; i < 5; i++) {
                setTimeout(function () {
                    var heart = document.createElement('div');
                    heart.textContent = hearts[Math.floor(Math.random() * hearts.length)];
                    heart.style.position = 'fixed';
                    heart.style.fontSize = '24px';
                    heart.style.pointerEvents = 'none';
                    heart.style.zIndex = '9999';

                    var buttonRect = likeButton.getBoundingClientRect();
                    heart.style.left = (buttonRect.left + buttonRect.width / 2 - 12 + (Math.random() - 0.5) * 40) + 'px';
                    heart.style.top = (buttonRect.top + buttonRect.height / 2 - 12) + 'px';

                    document.body.appendChild(heart);

                    // 动画
                    var duration = 1500 + Math.random() * 500;
                    var distance = 80 + Math.random() * 40;
                    var angle = (Math.random() - 0.5) * 60;

                    heart.animate([
                        {
                            transform: 'translateY(0) translateX(0) rotate(0deg) scale(1)',
                            opacity: 1
                        },
                        {
                            transform: 'translateY(-' + distance + 'px) translateX(' + angle + 'px) rotate(' + (angle * 2) + 'deg) scale(1.5)',
                            opacity: 0
                        }
                    ], {
                        duration: duration,
                        easing: 'ease-out'
                    });

                    // 移除元素
                    setTimeout(function () {
                        document.body.removeChild(heart);
                    }, duration);
                }, i * 100);
            }
        }

        // 初始化
        initLikeStatus();
    });

    /* ===== 返回顶部按钮 & 阅读进度条 ===== */
    ready(function () {
        var backToTopBtn = document.getElementById('back-to-top');
        var progressBar = document.getElementById('reading-progress-bar');

        if (!backToTopBtn && !progressBar) return;

        // 监听滚动事件（rAF 节流，让进度环与阅读进度条平滑刷新）
        var scrollTicking = false;
        function updateScrollIndicators() {
            var scrollable = document.documentElement.scrollHeight - window.innerHeight;
            var scrollPercentage = scrollable > 0 ? Math.min(100, Math.max(0, (window.pageYOffset / scrollable) * 100)) : 0;

            if (backToTopBtn) {
                if (window.pageYOffset > 300) {
                    backToTopBtn.classList.add('show');
                } else {
                    backToTopBtn.classList.remove('show');
                }
                backToTopBtn.style.setProperty('--scroll-percentage', scrollPercentage + '%');
            }

            if (progressBar) {
                progressBar.style.width = scrollPercentage + '%';
            }
        }
        window.addEventListener('scroll', function () {
            if (scrollTicking) return;
            scrollTicking = true;
            window.requestAnimationFrame(function () {
                scrollTicking = false;
                updateScrollIndicators();
            });
        }, { passive: true });
        updateScrollIndicators();

        if (!backToTopBtn) return;

        // 点击返回顶部
        backToTopBtn.addEventListener('click', function () {
            // 平滑滚动到顶部
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });

            // 添加点击动画
            backToTopBtn.style.transform = 'scale(0.9)';
            setTimeout(function () {
                backToTopBtn.style.transform = '';
            }, 150);
        });

        // 双击快速回顶
        var lastClickTime = 0;
        backToTopBtn.addEventListener('click', function () {
            var currentTime = new Date().getTime();
            var timeDiff = currentTime - lastClickTime;

            if (timeDiff < 500 && timeDiff > 0) {
                // 双击快速回顶（无动画）
                window.scrollTo({
                    top: 0,
                    behavior: 'auto'
                });
            }

            lastClickTime = currentTime;
        });
    });

    /* ===== 移动/平板端目录抽屉 ===== */
    ready(function () {
        var btn = document.getElementById('mobile-toc-btn');
        var drawer = document.getElementById('mobile-toc-drawer');
        var closeBtn = document.getElementById('mobile-toc-close');
        var list = drawer ? drawer.querySelector('.mobile-toc-list') : null;

        if (!btn || !drawer || !list) return;

        function highlightCurrent() {
            var links = list.querySelectorAll('a');
            var activeId = null;
            var scrollY = window.pageYOffset + 120;
            Array.prototype.forEach.call(links, function (a) {
                var href = a.getAttribute('href');
                if (!href || href.charAt(0) !== '#') return;
                var heading = document.getElementById(href.slice(1));
                if (heading && heading.offsetTop <= scrollY) {
                    activeId = href;
                }
            });
            Array.prototype.forEach.call(links, function (a) {
                var li = a.parentNode;
                if (li && li.classList) {
                    li.classList.toggle('active', a.getAttribute('href') === activeId);
                }
            });
        }

        function openDrawer() {
            highlightCurrent();
            drawer.classList.add('open');
            drawer.setAttribute('aria-hidden', 'false');
            btn.setAttribute('aria-expanded', 'true');
            document.body.style.overflow = 'hidden';
        }

        function closeDrawer() {
            drawer.classList.remove('open');
            drawer.setAttribute('aria-hidden', 'true');
            btn.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        }

        btn.addEventListener('click', openDrawer);
        if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
        drawer.addEventListener('click', function (e) {
            if (e.target === drawer) closeDrawer();
        });
        list.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('a') : null;
            if (!a) return;
            var href = a.getAttribute('href');
            if (!href || href.charAt(0) !== '#') return;
            var target = document.getElementById(href.slice(1));
            closeDrawer();
            if (target) {
                e.preventDefault();
                var top = target.getBoundingClientRect().top + window.pageYOffset - 80;
                window.scrollTo({ top: top, behavior: 'smooth' });
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && drawer.classList.contains('open')) {
                closeDrawer();
            }
        });
    });
})();

/* ===== Post content enhancements: alt fallback / lightbox / scrollable tables ===== */
(function () {
    'use strict';

    function ready(fn) {
        if (document.readyState !== 'loading') { fn(); }
        else { document.addEventListener('DOMContentLoaded', fn); }
    }

    ready(function () {
        var container = document.querySelector('.post-container');
        if (!container) return;

        var title = (document.title || '').split(' - ')[0];

        // 1. alt fallback (loading="lazy" / decoding="async" 由 post layout 在服务端输出)
        var imgs = container.querySelectorAll('img');
        Array.prototype.forEach.call(imgs, function (img, i) {
            if (!img.getAttribute('alt')) img.setAttribute('alt', title + ' - 图 ' + (i + 1));
        });

        // 2. wrap tables so wide tables scroll horizontally
        Array.prototype.forEach.call(container.querySelectorAll('table'), function (table) {
            table.classList.add('table');
            if (table.parentNode.classList && (table.parentNode.classList.contains('table-scroll') || table.parentNode.classList.contains('table-responsive'))) return;
            var wrap = document.createElement('div');
            wrap.className = 'table-scroll';
            table.parentNode.insertBefore(wrap, table);
            wrap.appendChild(table);
        });

        // 3. minimal lightbox (images not wrapped in links)
        var overlay = null;
        function closeLightbox() {
            if (!overlay) return;
            document.body.removeChild(overlay);
            overlay = null;
            document.removeEventListener('keydown', onKey);
        }
        function onKey(e) { if (e.key === 'Escape') closeLightbox(); }
        function openLightbox(src, alt) {
            closeLightbox();
            overlay = document.createElement('div');
            overlay.className = 'lightbox-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-label', '图片预览');
            overlay.tabIndex = -1;
            var big = document.createElement('img');
            big.src = src;
            big.alt = alt || '';
            overlay.appendChild(big);
            overlay.addEventListener('click', closeLightbox);
            document.addEventListener('keydown', onKey);
            document.body.appendChild(overlay);
            overlay.focus();
        }
        container.addEventListener('click', function (e) {
            var t = e.target;
            if (!t || t.tagName !== 'IMG') return;
            if (t.closest('a')) return;
            openLightbox(t.currentSrc || t.src, t.alt);
        });

        // 4. responsive tables on non-post pages already covered; wrap YouTube/Vimeo embeds
        Array.prototype.forEach.call(
            container.querySelectorAll('iframe[src*="youtube.com"], iframe[src*="vimeo.com"]'),
            function (iframe) {
                if (iframe.parentNode && iframe.parentNode.classList && iframe.parentNode.classList.contains('embed-responsive')) return;
                var wrap = document.createElement('div');
                wrap.className = 'embed-responsive embed-responsive-16by9';
                iframe.classList.add('embed-responsive-item');
                iframe.parentNode.insertBefore(wrap, iframe);
                wrap.appendChild(iframe);
            }
        );

        // 5. native heading anchor links (replaces external anchor-js CDN)
        var bodyEl = container.querySelector('.post-body') || container;
        var headingNodes = bodyEl.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]');
        Array.prototype.forEach.call(headingNodes, function (h) {
            if (h.querySelector('.anchorjs-link')) return;
            var a = document.createElement('a');
            a.className = 'anchorjs-link';
            a.href = '#' + h.id;
            a.setAttribute('aria-label', '本节锚点链接');
            a.textContent = '#';
            h.appendChild(a);
        });
    });
})();

/* ===== Native sticky navbar + desktop side catalog (replaces jQuery / hux-blog.js / jquery.nav.js) ===== */
(function () {
    'use strict';

    function ready(fn) {
        if (document.readyState !== 'loading') { fn(); }
        else { document.addEventListener('DOMContentLoaded', fn); }
    }

    ready(function () {
        var navbar = document.querySelector('.navbar-custom');
        var headerContainer = document.querySelector('.intro-header .container');
        var sideCatalog = document.querySelector('.side-catalog');
        var desktopList = document.querySelector('.catalog-body');
        var mobileList = document.querySelector('.mobile-toc-list');
        var mobileBtn = document.getElementById('mobile-toc-btn');
        var catalogToggle = document.querySelector('.catalog-toggle');

        // 1. Build catalog from .post-body headings
        var hasCatalog = false;
        if (desktopList || mobileList) {
            var postBody = document.querySelector('div.post-body') || document.querySelector('div.post-container');
            if (postBody) {
                var headings = postBody.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]');
                var count = 0;
                Array.prototype.forEach.call(headings, function (h) {
                    // Use direct heading text without injected anchor "#"
                    var clone = h.cloneNode(true);
                    var anchor = clone.querySelector('.anchorjs-link');
                    if (anchor) anchor.parentNode.removeChild(anchor);
                    var text = (clone.textContent || '').trim();
                    if (!text) return;

                    var tag = h.tagName.toLowerCase();
                    if (desktopList) {
                        var li = document.createElement('li');
                        li.className = tag + '_nav';
                        var a = document.createElement('a');
                        a.setAttribute('rel', 'nofollow');
                        a.setAttribute('href', '#' + h.id);
                        a.setAttribute('title', text);
                        a.textContent = text;
                        li.appendChild(a);
                        desktopList.appendChild(li);
                    }
                    if (mobileList) {
                        var mli = document.createElement('li');
                        mli.className = tag + '_nav';
                        var ma = document.createElement('a');
                        ma.setAttribute('rel', 'nofollow');
                        ma.setAttribute('href', '#' + h.id);
                        ma.setAttribute('title', text);
                        ma.textContent = text;
                        mli.appendChild(ma);
                        mobileList.appendChild(mli);
                    }
                    count++;
                });

                if (count === 0) {
                    if (sideCatalog) sideCatalog.style.display = 'none';
                    if (mobileBtn) mobileBtn.style.display = 'none';
                } else {
                    hasCatalog = true;
                }
            }
        }

        // 2. Toggle desktop catalog fold
        if (catalogToggle && sideCatalog) {
            catalogToggle.addEventListener('click', function (e) {
                e.preventDefault();
                sideCatalog.classList.toggle('fold');
            });
        }

        // 3. Smooth scroll for desktop catalog links
        if (desktopList && hasCatalog) {
            desktopList.addEventListener('click', function (e) {
                var a = e.target.closest ? e.target.closest('a') : null;
                if (!a) return;
                var href = a.getAttribute('href');
                if (!href || href.charAt(0) !== '#') return;
                var target = document.getElementById(href.slice(1));
                if (!target) return;
                e.preventDefault();
                var top = target.getBoundingClientRect().top + window.pageYOffset - 80;
                window.scrollTo({ top: top, behavior: 'smooth' });
            });
        }

        // 4. Unified scroll handler: sticky navbar (all viewports) + fixed catalog + active heading highlight
        var headerHeight = navbar ? (navbar.offsetHeight || 56) : 56;
        var bannerHeight = headerContainer ? (headerContainer.offsetHeight || 220) : 220;
        var prevTop = window.pageYOffset || 0;
        var ticking = false;

        function keepCatalogActiveVisible(activeLi) {
            if (!sideCatalog || !activeLi) return;
            if (sideCatalog.scrollHeight <= sideCatalog.clientHeight) return;
            var boxRect = sideCatalog.getBoundingClientRect();
            var itemRect = activeLi.getBoundingClientRect();
            if (itemRect.top < boxRect.top + 8) {
                sideCatalog.scrollTop -= (boxRect.top + 8 - itemRect.top);
            } else if (itemRect.bottom > boxRect.bottom - 8) {
                sideCatalog.scrollTop += (itemRect.bottom - boxRect.bottom + 8);
            }
        }

        function onScroll() {
            var currentTop = window.pageYOffset || 0;

            if (navbar) {
                if (currentTop < prevTop) {
                    if (currentTop > 0 && navbar.classList.contains('is-fixed')) {
                        navbar.classList.add('is-visible');
                    } else {
                        navbar.classList.remove('is-visible', 'is-fixed');
                    }
                } else if (currentTop > prevTop) {
                    navbar.classList.remove('is-visible');
                    if (currentTop > headerHeight && !navbar.classList.contains('is-fixed')) {
                        navbar.classList.add('is-fixed');
                    }
                }
            }
            prevTop = currentTop;

            if (sideCatalog && hasCatalog && window.innerWidth >= 1200) {
                if (currentTop > bannerHeight + 41) {
                    sideCatalog.classList.add('fixed');
                } else {
                    sideCatalog.classList.remove('fixed');
                }

                if (desktopList) {
                    var items = desktopList.querySelectorAll('li');
                    var activeIdx = -1;
                    var probe = currentTop + 120;
                    for (var i = 0; i < items.length; i++) {
                        var link = items[i].querySelector('a');
                        if (!link) continue;
                        var href = link.getAttribute('href');
                        if (!href || href.charAt(0) !== '#') continue;
                        var h = document.getElementById(href.slice(1));
                        if (h && h.getBoundingClientRect().top + currentTop <= probe) {
                            activeIdx = i;
                        }
                    }
                    var activeLi = null;
                    for (var j = 0; j < items.length; j++) {
                        var isAct = j === activeIdx;
                        if (items[j].classList.contains('active') !== isAct) {
                            items[j].classList.toggle('active', isAct);
                        }
                        if (isAct) activeLi = items[j];
                    }
                    if (activeLi) keepCatalogActiveVisible(activeLi);
                }
            }
        }

        window.addEventListener('scroll', function () {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(function () {
                ticking = false;
                onScroll();
            });
        }, { passive: true });
        onScroll();
    });
})();
