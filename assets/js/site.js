/**
 * GodPoori — «تمساح» pre-order: motion + checkout. (v2)
 *
 * Motion is decoration only: everything works without it, it pauses when
 * off-screen or in a background tab, and "reduce motion" turns it off.
 * The checkout talks to admin-ajax.php (gp_po_checkout / gp_preorder_paypal);
 * the server repeats every check.
 */
(function () {
	'use strict';

	var doc = document;
	var root = doc.documentElement;
	var CFG = window.GP_SITE || {};
	var TXT = CFG.texts || {};
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

	/* -------------------------------------------------------- helpers -- */

	function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
	function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
	function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
	function pad(n, len) { n = String(n); while (n.length < (len || 2)) { n = '0' + n; } return n; }
	function now() { return window.performance && performance.now ? performance.now() : Date.now(); }

	function fa(value) {
		return String(value).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; });
	}

	function latin(value) {
		return String(value || '')
			.replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
			.replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); });
	}

	function money(n) {
		return fa(Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬'));
	}

	function moneyLatin(n) {
		return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	}

	var store = {
		get: function (k) {
			try { return JSON.parse(window.sessionStorage.getItem(k) || 'null'); } catch (e) { return null; }
		},
		set: function (k, v) {
			try { window.sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ }
		}
	};

	function inView(el, cb, opts) {
		if (!('IntersectionObserver' in window)) {
			cb(true);
			return null;
		}

		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (e) { cb(e.isIntersecting, e); });
		}, opts || { threshold: 0 });

		io.observe(el);
		return io;
	}

	var pageVisible = !doc.hidden;
	var onVisible = [];
	doc.addEventListener('visibilitychange', function () {
		pageVisible = !doc.hidden;
		if (pageVisible) { onVisible.forEach(function (fn) { fn(); }); }
	});

	/* --------------------------------------------------------- header -- */

	var header = $('[data-gp-header]');
	var lastY = window.scrollY;
	var menuOpen = false;

	function onScrollHeader() {
		var y = window.scrollY;

		if (header) {
			header.classList.toggle('is-solid', y > 40);
			header.classList.toggle('is-hidden', !menuOpen && y > 640 && y > lastY + 2);

			if (y < lastY - 2) {
				header.classList.remove('is-hidden');
			}
		}

		lastY = y;
	}

	/* ----------------------------------------------------------- menu -- */

	var menu = $('[data-gp-menu]');
	var menuBtn = $('[data-gp-menu-open]');

	function setMenu(open) {
		if (!menu) { return; }

		menuOpen = open;
		menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
		root.classList.toggle('gp-menu-open', open);

		if (open) {
			menu.hidden = false;
			void menu.offsetWidth;
			menu.classList.add('is-open');
			var first = $('[data-gp-menu-link]', menu);
			if (first) { first.focus({ preventScroll: true }); }
		} else {
			menu.classList.remove('is-open');
			window.setTimeout(function () { if (!menuOpen) { menu.hidden = true; } }, 360);
			menuBtn.focus({ preventScroll: true });
		}
	}

	if (menu && menuBtn) {
		menuBtn.addEventListener('click', function () { setMenu(!menuOpen); });
		$('[data-gp-menu-close]', menu).addEventListener('click', function () { setMenu(false); });
		$$('[data-gp-menu-link]', menu).forEach(function (a) {
			a.addEventListener('click', function () { setMenu(false); });
		});
		doc.addEventListener('keydown', function (e) {
			if (menuOpen && e.key === 'Escape') { setMenu(false); }
		});
	}

	/* --------------------------------------------------------- reveal -- */

	var revealEls = $$('[data-gp-reveal]');

	if ('IntersectionObserver' in window && !reduceMotion) {
		var revealIO = new IntersectionObserver(function (entries) {
			entries.forEach(function (e) {
				if (e.isIntersecting) {
					e.target.classList.add('is-in');
					revealIO.unobserve(e.target);
				}
			});
		}, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

		revealEls.forEach(function (el) { revealIO.observe(el); });
	} else {
		revealEls.forEach(function (el) { el.classList.add('is-in'); });
	}

	/* ------------------------------------- decode (Latin captions) ---- */

	var NOISE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>[]';

	function decode(el) {
		if (el.getAttribute('data-done')) { return; }

		el.setAttribute('data-done', '1');

		var text = el.textContent;
		var len = text.length;
		var start = now();
		var dur = 320 + len * 26;
		var at = [];

		for (var i = 0; i < len; i++) { at.push(0.15 + 0.6 * Math.random() + 0.25 * (i / len)); }

		el.classList.add('is-decoding');

		var step = function () {
			var p = (now() - start) / dur;
			var out = '';

			for (var j = 0; j < len; j++) {
				var ch = text.charAt(j);
				out += (ch === ' ' || p >= at[j]) ? ch : NOISE.charAt((Math.random() * NOISE.length) | 0);
			}

			el.textContent = out;

			if (p < 1) {
				window.requestAnimationFrame(step);
			} else {
				el.textContent = text;
				el.classList.remove('is-decoding');
			}
		};

		window.requestAnimationFrame(step);
	}

	if (!reduceMotion) {
		$$('[data-gp-decode]').forEach(function (el) {
			var io = inView(el, function (on) {
				if (on) {
					decode(el);
					if (io) { io.unobserve(el); }
				}
			}, { threshold: 0.6 });
		});
	}

	/* -------------------------------------------------------- glitch -- */

	$$('[data-gp-glitch]').forEach(function (el) {
		if (reduceMotion) { return; }

		var on = false;
		var timer = null;

		var fire = function () {
			el.classList.remove('is-glitch');
			void el.offsetWidth;
			el.classList.add('is-glitch');
			window.setTimeout(function () { el.classList.remove('is-glitch'); }, 480);
		};

		var loop = function () {
			window.clearTimeout(timer);
			timer = window.setTimeout(function () {
				if (on && pageVisible) { fire(); }
				loop();
			}, 2400 + Math.random() * 3800);
		};

		inView(el, function (v) { on = v; });
		loop();
	});

	/* ------------------------------------------- hero: ASCII crocodile -- */

	var hero = $('[data-gp-hero]');
	var ascii = hero ? $('[data-gp-ascii]', hero) : null;

	if (hero && ascii && ascii.getContext) {
		(function () {
			var ctx = ascii.getContext('2d');

			if (!ctx) { return; }

			// Empty → dense. The flicker glyphs spell the album now and then.
			var RAMP = ' .\'`^",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$';
			var GLYPHS = RAMP + 'TEMSAH░▒▓█<>/\\|=+*#';
			var RAMP_N = RAMP.length;
			var NOISE_FROM = 12;
			var BG = '#050605';
			var BONE = '#e9e5d6';
			var ACIDC = '#d2f23c';
			var monoFamily = (window.getComputedStyle(root).getPropertyValue('--mono') || 'monospace').trim();

			var map = null;
			var mw0 = 0;
			var mh0 = 0;
			var W = 0;
			var H = 0;
			var dpr = 1;
			var cw = 7;
			var ch = 12;
			var cols = 0;
			var rows = 0;
			var N = 0;
			var rest = null;
			var restCol = null;
			var alpha = null;
			var settle = null;
			var flick = null;
			var flickCol = null;
			var flickList = [];
			var atlas = null;
			var aw = 0;
			var ah = 0;
			var small = false;
			var R = 150;
			var D = 16;
			var heroOn = true;
			var running = false;
			var decodeStart = 0;
			var decoding = false;
			var prevRect = null;
			var lastFrame = 0;
			var lastFlick = 0;
			var slow = 0;
			var hudXY = $('[data-gp-hud="xy"]', hero);
			var hudGrid = $('[data-gp-hud="grid"]', hero);
			var pointer = { x: 0, y: 0, t: -1e9, on: false };
			var trail = [];
			var pulses = [];
			var t0 = now();

			function randGlyph() { return NOISE_FROM + ((Math.random() * (GLYPHS.length - NOISE_FROM)) | 0); }

			function loadMap(img) {
				var iw = img.naturalWidth;
				var ih = img.naturalHeight;
				var scale = Math.min(1, 480 / Math.max(iw, ih));
				var c = doc.createElement('canvas');

				c.width = Math.max(1, Math.round(iw * scale));
				c.height = Math.max(1, Math.round(ih * scale));

				var cx = c.getContext('2d');
				cx.drawImage(img, 0, 0, c.width, c.height);

				var data = cx.getImageData(0, 0, c.width, c.height).data; // throws on a cross-origin image
				map = new Float32Array(c.width * c.height);

				for (var i = 0, p = 0; i < map.length; i++, p += 4) {
					map[i] = (data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11) / 255;
				}

				mw0 = c.width;
				mh0 = c.height;
			}

			function sample(u, v) {
				if (u < 0 || u > 1 || v < 0 || v > 1) { return 0; }

				var x = u * (mw0 - 1);
				var y = v * (mh0 - 1);
				var x0 = x | 0;
				var y0 = y | 0;
				var x1 = Math.min(mw0 - 1, x0 + 1);
				var y1 = Math.min(mh0 - 1, y0 + 1);
				var fx = x - x0;
				var fy = y - y0;
				var a = map[y0 * mw0 + x0] * (1 - fx) + map[y0 * mw0 + x1] * fx;
				var b = map[y1 * mw0 + x0] * (1 - fx) + map[y1 * mw0 + x1] * fx;

				return a * (1 - fy) + b * fy;
			}

			function buildAtlas(fontPx) {
				aw = Math.ceil(cw * dpr);
				ah = Math.ceil(ch * dpr);
				atlas = doc.createElement('canvas');
				atlas.width = aw * GLYPHS.length;
				atlas.height = ah * 2;

				var a = atlas.getContext('2d');
				a.font = (fontPx * dpr) + 'px ' + monoFamily;
				a.textAlign = 'center';
				a.textBaseline = 'middle';

				for (var row = 0; row < 2; row++) {
					a.fillStyle = row ? ACIDC : BONE;

					for (var g = 1; g < GLYPHS.length; g++) {
						a.fillText(GLYPHS.charAt(g), g * aw + aw / 2, row * ah + ah / 2 + dpr * 0.5);
					}
				}
			}

			function layout() {
				W = hero.clientWidth;
				H = hero.clientHeight;
				dpr = Math.min(window.devicePixelRatio || 1, 2);
				small = W < 760;

				var fontPx = small ? 9 : (W > 1700 ? 12 : 11);

				cw = fontPx * 0.64;
				ch = fontPx * 1.14;
				cols = Math.ceil(W / cw);
				rows = Math.ceil(H / ch);
				N = cols * rows;
				R = small ? 95 : 150;
				D = small ? 12 : 17;

				ascii.width = Math.round(W * dpr);
				ascii.height = Math.round(H * dpr);
				ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

				buildAtlas(fontPx);

				// Where the croc sits: mirrored so the jaws face the text side.
				var ia = mw0 / mh0;
				var mw;
				var mh;
				var mx;
				var my;

				if (small) {
					mh = H * 0.62;
					mw = mh * ia;
					if (mw < W * 1.3) { mw = W * 1.3; mh = mw / ia; }
					mx = W * 0.5 - mw * 0.42;
					my = H * 0.07;
				} else {
					if (W / H > ia) { mw = W; mh = W / ia; } else { mh = H; mw = H * ia; }
					mw *= 1.05;
					mh *= 1.05;
					mx = (W - mw) * 0.2 - W * 0.04;
					my = (H - mh) * 0.55;
				}

				rest = new Uint8Array(N);
				restCol = new Uint8Array(N);
				alpha = new Float32Array(N);
				settle = new Float32Array(N);
				flick = new Uint8Array(N);
				flickCol = new Uint8Array(N);
				flickList = [];

				for (var r = 0; r < rows; r++) {
					for (var c = 0; c < cols; c++) {
						var i = r * cols + c;
						var u = 1 - ((c + 0.5) * cw - mx) / mw;
						var v = ((r + 0.5) * ch - my) / mh;
						var l = clamp((sample(u, v) - 0.05) / 0.9, 0, 1);

						if (l < 0.06) {
							if (Math.random() < 0.01) {
								rest[i] = 1;
								alpha[i] = 0.18;
							}
						} else {
							rest[i] = 1 + Math.min(RAMP_N - 2, (Math.pow(l, 0.9) * (RAMP_N - 2)) | 0);
							alpha[i] = 0.16 + 0.84 * Math.pow(l, 0.85);
							if (l > 0.82 && Math.random() < 0.035) { restCol[i] = 1; }
						}

						settle[i] = 0.12 + (c / cols) * 0.85 + Math.random() * 0.35;
					}
				}

				if (hudGrid) { hudGrid.textContent = 'GRID ' + pad(cols, 3) + ' × ' + pad(rows, 3); }
			}

			// Draw every cell in the grid-aligned box [c0..c1] × [r0..r1].
			function renderRect(c0, r0, c1, r1, t, infl, rings) {
				c0 = clamp(c0, 0, cols - 1);
				c1 = clamp(c1, 0, cols - 1);
				r0 = clamp(r0, 0, rows - 1);
				r1 = clamp(r1, 0, rows - 1);

				if (c1 < c0 || r1 < r0) { return; }

				var x = c0 * cw;
				var y = r0 * ch;
				var w = (c1 - c0 + 1) * cw;
				var h = (r1 - r0 + 1) * ch;
				var dt = decoding ? (t - decodeStart) / 1000 : 9;
				var nI = infl ? infl.length : 0;
				var nR = rings ? rings.length : 0;

				ctx.save();
				ctx.beginPath();
				ctx.rect(x, y, w, h);
				ctx.clip();
				ctx.globalAlpha = 1;
				ctx.fillStyle = BG;
				ctx.fillRect(x, y, w, h);

				for (var r = r0; r <= r1; r++) {
					var cy = r * ch + ch / 2;

					for (var c = c0; c <= c1; c++) {
						var i = r * cols + c;
						var cx = c * cw + cw / 2;
						var g = rest[i];
						var a = alpha[i];
						var col = restCol[i];
						var ox = 0;
						var oy = 0;
						var f = 0;

						if (decoding) {
							var st = settle[i];

							if (dt < st - 0.3) {
								g = 0;
							} else if (dt < st) {
								if (g || Math.random() < 0.35) {
									g = randGlyph();
									col = 1;
									a = 0.85;
								} else {
									g = 0;
								}
							}
						}

						for (var k = 0; k < nI; k++) {
							var I = infl[k];
							var ddx = cx - I.x;
							var ddy = cy - I.y;
							var d2 = ddx * ddx + ddy * ddy;

							if (d2 < I.r2) {
								var d = Math.sqrt(d2) || 1;
								var ff = (1 - d / I.r) * I.s;

								if (ff > f) { f = ff; }

								if (I.push) {
									var push = ff * ff * D;
									ox += ddx / d * push;
									oy += ddy / d * push;
								}
							}
						}

						for (var q = 0; q < nR; q++) {
							var P = rings[q];
							var ex = cx - P.x;
							var ey = cy - P.y;
							var dd = Math.abs(Math.sqrt(ex * ex + ey * ey) - P.rad);

							if (dd < 16) {
								var fr = (1 - dd / 16) * P.s;
								if (fr > f) { f = fr; }
							}
						}

						if (f > 0.02) {
							if (f > 0.3) { col = 1; }

							if (!g) {
								if (f > 0.14) {
									g = f > 0.55 ? randGlyph() : 2;
									a = f * 0.55;
								}
							} else {
								a = Math.min(1, a + f * 0.75);
								if (f > 0.5 && Math.random() < 0.28) { g = randGlyph(); }
							}
						}

						if (flick[i]) {
							g = flick[i];
							col = flickCol[i];
							a = 0.95;
						}

						if (!g) { continue; }

						ctx.globalAlpha = a;
						ctx.drawImage(atlas, g * aw, col * ah, aw, ah, c * cw + ox, r * ch + oy, cw, ch);
					}
				}

				ctx.restore();
			}

			function renderAll(t) {
				renderRect(0, 0, cols - 1, rows - 1, t, null, null);
			}

			function influences(t) {
				var list = [];
				var hx = null;
				var hy = null;

				if (pointer.on && t - pointer.t < 2600) {
					hx = pointer.x;
					hy = pointer.y;
					list.push({ x: hx, y: hy, r: R, r2: R * R, s: 1, push: true });
				} else {
					// Nobody pointing: a slow light wanders over the croc.
					var s = (t - t0) / 1000;
					var gr = R * 0.85;
					hx = W * (small ? 0.5 + 0.3 * Math.sin(s * 0.33) : 0.34 + 0.22 * Math.sin(s * 0.23));
					hy = H * (small ? 0.3 + 0.16 * Math.sin(s * 0.41 + 1.2) : 0.48 + 0.2 * Math.sin(s * 0.31 + 1));
					list.push({ x: hx, y: hy, r: gr, r2: gr * gr, s: 0.62, push: true });
				}

				for (var k = trail.length - 1; k >= 0; k--) {
					var age = t - trail[k].t;

					if (age > 650) {
						trail.splice(0, k + 1);
						break;
					}

					var tr = R * 0.42;
					list.push({ x: trail[k].x, y: trail[k].y, r: tr, r2: tr * tr, s: (1 - age / 650) * 0.9, push: false });
				}

				if (hudXY) { hudXY.textContent = 'X ' + pad(Math.max(0, Math.round(hx)), 4) + ' · Y ' + pad(Math.max(0, Math.round(hy)), 4); }

				return list;
			}

			function ringsAt(t) {
				var out = [];

				for (var k = pulses.length - 1; k >= 0; k--) {
					var age = (t - pulses[k].t) / 1000;

					if (age > 1.1) {
						pulses.splice(k, 1);
						continue;
					}

					out.push({ x: pulses[k].x, y: pulses[k].y, rad: age * 620, s: 1 - age / 1.1 });
				}

				return out;
			}

			function boxOf(infl, rings) {
				var b = null;
				var add = function (x0, y0, x1, y1) {
					if (!b) {
						b = [x0, y0, x1, y1];
					} else {
						b[0] = Math.min(b[0], x0);
						b[1] = Math.min(b[1], y0);
						b[2] = Math.max(b[2], x1);
						b[3] = Math.max(b[3], y1);
					}
				};

				infl.forEach(function (I) {
					var m = I.r + D + cw;
					add(I.x - m, I.y - m, I.x + m, I.y + m);
				});

				rings.forEach(function (P) {
					var m = P.rad + 20;
					add(P.x - m, P.y - m, P.x + m, P.y + m);
				});

				return b;
			}

			function frame() {
				if (!running) { return; }

				if (!heroOn || !pageVisible) {
					running = false;
					return;
				}

				window.requestAnimationFrame(frame);

				var t = now();

				if (t - lastFrame < 32) { return; }

				var gap = t - lastFrame;
				lastFrame = t;

				// A device that can't keep up gets the still picture.
				if (gap > 90 && !decoding) { slow++; } else if (slow > 0) { slow -= 0.25; }
				if (slow > 30) {
					running = false;
					decoding = false;
					renderAll(t);
					return;
				}

				if (decoding) {
					if ((t - decodeStart) / 1000 > 1.4) {
						decoding = false;
					}

					renderAll(t);
					prevRect = null;
					return;
				}

				// flickers: a few characters change for a moment
				for (var k = flickList.length - 1; k >= 0; k--) {
					var fl = flickList[k];

					if (t > fl.until) {
						flick[fl.i] = 0;
						flickList.splice(k, 1);
						renderRect(fl.c, fl.r, fl.c, fl.r, t, null, null);
					}
				}

				if (t - lastFlick > 80) {
					lastFlick = t;

					for (var n = 0, tries = 0; n < (small ? 3 : 6) && tries < 40; tries++) {
						var i = (Math.random() * N) | 0;

						if (rest[i] > 1 && !flick[i]) {
							flick[i] = randGlyph();
							flickCol[i] = Math.random() < 0.45 ? 1 : 0;

							var fc = i % cols;
							var fr = (i / cols) | 0;
							flickList.push({ i: i, c: fc, r: fr, until: t + 110 + Math.random() * 380 });
							renderRect(fc, fr, fc, fr, t, null, null);
							n++;
						}
					}
				}

				var infl = influences(t);
				var rings = ringsAt(t);
				var box = boxOf(infl, rings);
				var rect = box ? [Math.floor(box[0] / cw), Math.floor(box[1] / ch), Math.ceil(box[2] / cw), Math.ceil(box[3] / ch)] : null;

				if (prevRect && rect) {
					var u = [Math.min(rect[0], prevRect[0]), Math.min(rect[1], prevRect[1]), Math.max(rect[2], prevRect[2]), Math.max(rect[3], prevRect[3])];
					renderRect(u[0], u[1], u[2], u[3], t, infl, rings);
				} else if (rect) {
					renderRect(rect[0], rect[1], rect[2], rect[3], t, infl, rings);
				} else if (prevRect) {
					renderRect(prevRect[0], prevRect[1], prevRect[2], prevRect[3], t, null, null);
				}

				prevRect = rect;
			}

			function start() {
				if (running || reduceMotion) { return; }
				running = true;
				lastFrame = 0;
				window.requestAnimationFrame(frame);
			}

			var img = new Image();

			img.decoding = 'async';
			img.onload = function () {
				try {
					loadMap(img);
				} catch (e) {
					return; // a picture from another site: keep the still image
				}

				layout();
				hero.classList.add('is-ascii');

				if (reduceMotion) {
					renderAll(now());
					return;
				}

				decoding = true;
				decodeStart = now();
				renderAll(decodeStart);
				start();
			};
			img.src = ascii.getAttribute('data-src');

			inView(hero, function (on) {
				heroOn = on;
				if (on && map) { start(); }
			});

			onVisible.push(function () { if (map) { start(); } });

			if (!reduceMotion) {
				hero.addEventListener('pointermove', function (e) {
					var r = hero.getBoundingClientRect();
					var x = e.clientX - r.left;
					var y = e.clientY - r.top;
					var last = trail[trail.length - 1];

					pointer.x = x;
					pointer.y = y;
					pointer.t = now();
					pointer.on = e.pointerType === 'mouse' || e.pointerType === 'pen';

					if (pointer.on && (!last || Math.abs(last.x - x) + Math.abs(last.y - y) > 14)) {
						trail.push({ x: x, y: y, t: pointer.t });
						if (trail.length > 18) { trail.shift(); }
					}
				}, { passive: true });

				hero.addEventListener('pointerleave', function () { pointer.on = false; });

				hero.addEventListener('pointerdown', function (e) {
					if (e.target.closest('a, button')) { return; }

					var r = hero.getBoundingClientRect();
					pulses.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: now() });
					if (pulses.length > 3) { pulses.shift(); }
				}, { passive: true });
			}

			var lastW = 0;
			var lastH = 0;
			var resizeT = null;

			window.addEventListener('resize', function () {
				window.clearTimeout(resizeT);
				resizeT = window.setTimeout(function () {
					if (!map) { return; }

					var w = hero.clientWidth;
					var h = hero.clientHeight;

					// Phones resize when the address bar slides; ignore small height changes.
					if (w === lastW && Math.abs(h - lastH) < 120) { return; }

					lastW = w;
					lastH = h;
					layout();
					renderAll(now());
					prevRect = null;
				}, 180);
			}, { passive: true });

			lastW = hero.clientWidth;
			lastH = hero.clientHeight;
		})();
	}

	/* ------------------------------------------------------ countdown -- */

	var countEl = $('[data-gp-countdown]');

	if (countEl) {
		var target = parseInt(countEl.getAttribute('data-gp-countdown'), 10) || 0;
		var parts = {};

		['d', 'h', 'm', 's'].forEach(function (u) { parts[u] = $('[data-u="' + u + '"]', countEl); });

		var tick = function () {
			var left = Math.max(0, target - Date.now());

			if (left <= 0) {
				countEl.innerHTML = '';
				var done = doc.createElement('span');
				done.className = 'gp-count__soon';
				done.setAttribute('dir', 'rtl');
				done.textContent = TXT.outNow || 'OUT NOW';
				countEl.appendChild(done);
				return;
			}

			var s = Math.floor(left / 1000);
			var vals = { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };

			Object.keys(vals).forEach(function (u) {
				if (parts[u]) { parts[u].textContent = pad(vals[u]); }
			});

			window.setTimeout(tick, 1000 - (Date.now() % 1000));
		};

		tick();
	}

	/* ------------------------------------------- edition cards glitch -- */

	$$('[data-gp-ed]').forEach(function (card) {
		if (reduceMotion) { return; }

		var timer = null;

		var glitch = function () {
			card.classList.remove('is-glitch');
			void card.offsetWidth;
			card.classList.add('is-glitch');
			window.clearTimeout(timer);
			timer = window.setTimeout(function () { card.classList.remove('is-glitch'); }, 560);
		};

		if (finePointer) {
			card.addEventListener('pointerenter', glitch);
		} else {
			inView(card, function (on, e) {
				if (on && e && e.intersectionRatio >= 0.5) { glitch(); }
			}, { threshold: [0.5] });
		}
	});

	/* --------------------------------------------- tracklist: the ring -- */

	var ringStage = $('[data-gp-ring]');

	if (ringStage) {
		(function () {
			var spin = $('[data-gp-ring-spin]', ringStage);
			var plates = $$('[data-gp-plate]', ringStage);
			var sec = ringStage.closest('[data-gp-ring-sec]') || doc;
			var panel = $('[data-gp-now]', sec);
			var degEl = $('[data-gp-ring-deg]', sec);
			var nEl = panel ? $('[data-now-n]', panel) : null;
			var nameEl = panel ? $('[data-now-name]', panel) : null;
			var metaEl = panel ? $('[data-now-meta]', panel) : null;
			var playBtn = panel ? $('[data-now-play]', panel) : null;
			var playText = panel ? $('[data-now-play-text]', panel) : null;
			var soonEl = panel ? $('[data-now-soon]', panel) : null;
			var progWrap = panel ? $('.gp-ring__prog', panel) : null;
			var progEl = panel ? $('[data-now-prog]', panel) : null;
			var BARS = [62, 38, 71, 47, 55, 80, 33, 66, 44, 58, 75, 41, 52, 69, 36, 61, 49, 73, 39, 57];
			var tracks = [];
			var count = plates.length;
			var stepDeg = 360 / Math.max(1, count);
			var AUTO = reduceMotion ? 0 : -6;
			var rot = 0;
			var shown = null;
			var vel = 0;
			var target = null;
			var dragging = false;
			var dragged = false;
			var moved = 0;
			var lastX = 0;
			var lastT = 0;
			var ringOn = false;
			var raf = 0;
			var last = 0;
			var sel = 0;
			var audio = null;
			var playing = -1;
			var holdUntil = 0;

			if (!spin || !count) { return; }

			try { tracks = JSON.parse(ringStage.getAttribute('data-tracks') || '[]') || []; } catch (e) { tracks = []; }

			function isOn() { return !!audio && playing !== -1 && !audio.paused; }

			function syncPlay() {
				var on = isOn() && playing === sel;

				if (playBtn) { playBtn.classList.toggle('is-playing', on); }
				if (playText) { playText.textContent = on ? 'توقف' : 'پخش تیزر'; }
				if (progWrap) { progWrap.classList.toggle('is-on', playing === sel && playing !== -1); }

				plates.forEach(function (p, k) { p.classList.toggle('is-playing', k === playing && isOn()); });
			}

			function render(i) {
				var t = tracks[i] || { n: i + 1 };
				var name = t.fa || t.en || '';

				if (nEl) { nEl.textContent = pad(t.n || i + 1); }

				if (nameEl) {
					nameEl.textContent = '';

					if (name) {
						nameEl.textContent = name;
					} else {
						var bar = doc.createElement('span');
						bar.className = 'gp-ring__bar';
						bar.style.setProperty('--bw', BARS[i % BARS.length] + '%');
						nameEl.appendChild(bar);
					}
				}

				if (metaEl) {
					var bits = [];
					if (t.fa && t.en) { bits.push(t.en); }
					if (t.feat) { bits.push('FT. ' + t.feat); }
					bits.push(t.dur || '?:??');
					metaEl.textContent = bits.join('  ·  ');
				}

				if (playBtn) { playBtn.hidden = !t.teaser; }
				if (soonEl) { soonEl.hidden = !!t.teaser; }
				if (progEl && playing !== i) { progEl.style.setProperty('--p', '0'); }

				syncPlay();
			}

			function stopAudio() {
				if (audio) { audio.pause(); }
				playing = -1;
				if (progEl) { progEl.style.setProperty('--p', '0'); }
				syncPlay();
			}

			function play(i) {
				var t = tracks[i];

				if (!t || !t.teaser) { return; }

				if (!audio) {
					audio = new Audio();
					audio.preload = 'none';
					audio.addEventListener('timeupdate', function () {
						if (progEl && audio.duration && playing === sel) {
							progEl.style.setProperty('--p', (audio.currentTime / audio.duration).toFixed(3));
						}
					});
					audio.addEventListener('ended', function () {
						playing = -1;
						if (progEl) { progEl.style.setProperty('--p', '0'); }
						holdUntil = now() + 1500;
						syncPlay();
					});
					audio.addEventListener('play', syncPlay);
					audio.addEventListener('pause', syncPlay);
					audio.addEventListener('error', function () {
						playing = -1;
						syncPlay();
						if (playText) { playText.textContent = 'پخش نشد'; }
					});
				}

				if (playing !== i) {
					audio.pause();
					audio.src = t.teaser;
					playing = i;
					if (progEl) { progEl.style.setProperty('--p', '0'); }
				}

				var pr = audio.play();
				if (pr && pr.catch) { pr.catch(function () { playing = -1; syncPlay(); }); }
				syncPlay();
			}

			function toggle(i) {
				if (isOn() && playing === i) {
					audio.pause();
					holdUntil = now() + 4000;
					return;
				}

				play(i);
			}

			function apply() {
				if (shown === rot) { return; }
				shown = rot;

				spin.style.setProperty('--rot', rot.toFixed(2) + 'deg');

				for (var i = 0; i < count; i++) {
					var c = Math.cos((i * stepDeg + rot) * Math.PI / 180);
					plates[i].style.setProperty('--o', (0.3 + 0.7 * Math.max(0, c)).toFixed(3));
				}

				if (degEl) {
					var deg = ((rot % 360) + 360) % 360;
					degEl.textContent = pad(deg.toFixed(1), 5) + '°';
				}
			}

			function frame(t) {
				raf = 0;

				var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
				var busy = isOn() || now() < holdUntil;

				last = t;

				if (!dragging) {
					if (target !== null) {
						var d = target - rot;
						rot += d * Math.min(1, dt * 7);
						if (Math.abs(d) < 0.05) { rot = target; target = null; }
					} else {
						vel *= Math.pow(0.06, dt);
						rot += ((busy ? 0 : AUTO) + vel) * dt;
					}
				}

				apply();

				if (ringOn && pageVisible) {
					raf = window.requestAnimationFrame(frame);
				}
			}

			function kick() {
				if (!raf && ringOn && pageVisible) {
					last = 0;
					raf = window.requestAnimationFrame(frame);
				}
			}

			function select(i, andPlay) {
				i = ((i % count) + count) % count;

				if (i !== sel) {
					if (playing !== -1 && playing !== i) { stopAudio(); }
					plates[sel].classList.remove('is-sel');
					sel = i;
					plates[sel].classList.add('is-sel');
					render(sel);
				}

				// Bring it to the front, the short way round.
				var diff = ((((-i * stepDeg) - rot) % 360) + 540) % 360 - 180;
				target = rot + diff;
				vel = 0;
				holdUntil = now() + 6000;

				if (reduceMotion) {
					rot = target;
					target = null;
					apply();
				}

				if (andPlay) { toggle(i); }

				kick();
			}

			ringStage.addEventListener('pointerdown', function (e) {
				if (e.button) { return; }
				dragging = true;
				dragged = false;
				moved = 0;
				lastX = e.clientX;
				lastT = now();
				vel = 0;
				target = null;
				ringStage.classList.add('is-drag');
				kick();
			});

			window.addEventListener('pointermove', function (e) {
				if (!dragging) { return; }

				var t = now();
				var dx = e.clientX - lastX;

				moved += Math.abs(dx);
				if (moved > 6) { dragged = true; }

				rot += dx * 0.24;
				vel = vel * 0.4 + (dx * 0.24) / Math.max(8, t - lastT) * 1000 * 0.6;
				lastX = e.clientX;
				lastT = t;
			}, { passive: true });

			var end = function () {
				if (!dragging) { return; }
				dragging = false;
				ringStage.classList.remove('is-drag');
				if (dragged) { holdUntil = now() + 2500; }
				kick();
			};

			window.addEventListener('pointerup', end);
			window.addEventListener('pointercancel', end);

			plates.forEach(function (p, i) {
				p.addEventListener('click', function (e) {
					if (dragged) {
						e.preventDefault();
						dragged = false;
						return;
					}

					select(i, true);
				});
			});

			ringStage.addEventListener('keydown', function (e) {
				if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
					e.preventDefault();
					select(sel + (e.key === 'ArrowLeft' ? 1 : -1), false);
					plates[sel].focus({ preventScroll: true });
				}
			});

			if (playBtn) {
				playBtn.addEventListener('click', function () { toggle(sel); });
			}

			inView(ringStage, function (on) {
				ringOn = on;
				if (on) { kick(); }
			});

			onVisible.push(kick);

			apply();
		})();
	}

	/* ------------------------------------------------------------ FAQ -- */

	$$('[data-gp-qa]').forEach(function (item) {
		var summary = $('summary', item);
		var body = $('.gp-qa__a', item);

		if (!summary || !body || reduceMotion || !body.animate) { return; }

		summary.addEventListener('click', function (e) {
			e.preventDefault();

			if (item.hasAttribute('data-anim')) { return; }

			item.setAttribute('data-anim', '');

			if (!item.open) {
				item.open = true;
				var h = body.scrollHeight;
				body.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.1,1)' })
					.onfinish = function () { item.removeAttribute('data-anim'); };
			} else {
				var h2 = body.scrollHeight;
				body.animate([{ height: h2 + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.65,0,.85,.25)' })
					.onfinish = function () { item.open = false; item.removeAttribute('data-anim'); };
			}
		});
	});

	/* --------------------------------------------------- scroll loop -- */

	var ticking = false;

	window.addEventListener('scroll', function () {
		if (ticking) { return; }
		ticking = true;

		window.requestAnimationFrame(function () {
			onScrollHeader();
			ticking = false;
		});
	}, { passive: true });

	onScrollHeader();

	/* -------------------------------------------------------- modals -- */

	var openStack = [];

	function modal(name) { return $('[data-gp-modal="' + name + '"]'); }

	function focusables(el) {
		return $$('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', el)
			.filter(function (n) { return n.offsetParent !== null && !n.closest('.gp-hp'); });
	}

	function openModal(name, opener) {
		var el = modal(name);

		if (!el) { return; }

		el._opener = opener || doc.activeElement;
		el.hidden = false;
		void el.offsetWidth;
		el.classList.add('is-open');
		root.classList.add('gp-locked');
		openStack.push(el);

		window.setTimeout(function () {
			var close = $('[data-gp-close].gp-iconbtn', el) || focusables(el)[0];
			if (close) { close.focus({ preventScroll: true }); }
		}, 60);
	}

	function closeModal(el) {
		if (!el || !el.classList.contains('is-open')) { return; }

		el.classList.remove('is-open');
		openStack = openStack.filter(function (m) { return m !== el; });

		if (!openStack.length) { root.classList.remove('gp-locked'); }

		window.setTimeout(function () {
			if (!el.classList.contains('is-open')) { el.hidden = true; }
		}, 560);

		if (el._opener && el._opener.focus) { el._opener.focus({ preventScroll: true }); }
	}

	doc.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-gp-close]');
		if (btn) { closeModal(btn.closest('.gp-modal')); }
	});

	doc.addEventListener('keydown', function (e) {
		var top = openStack[openStack.length - 1];

		if (!top) { return; }

		if (e.key === 'Escape') {
			closeModal(top);
			return;
		}

		if (e.key === 'Tab') {
			var list = focusables(top);

			if (!list.length) { return; }

			var first = list[0];
			var last = list[list.length - 1];

			if (e.shiftKey && doc.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && doc.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}
	});

	/* ------------------------------------------------------ checkout -- */

	var PP = CFG.paypal || {};
	var co = modal('checkout');
	var form = co ? $('[data-gp-co]', co) : null;
	var current = null;
	var nonceFresh = false;
	var paying = false;

	function field(name) { return form ? form.elements[name] : null; }

	function method() {
		var checked = form ? form.querySelector('input[name="method"]:checked') : null;
		return checked ? checked.value : 'sepal';
	}

	function isPaypal() {
		return method() === 'paypal' && current && current.key === 'digital' && PP.enabled;
	}

	function setErr(name, message) {
		var box = form.querySelector('[data-gp-err="' + name + '"]');
		var el = field(name);
		var wrap = el && el.closest ? el.closest('.gp-field') : null;

		if (box) { box.textContent = message || ''; }
		if (wrap) { wrap.classList.toggle('is-bad', !!message); }

		if (el && el.setAttribute && el.tagName) {
			if (message) { el.setAttribute('aria-invalid', 'true'); } else { el.removeAttribute('aria-invalid'); }
		}
	}

	function showError(message) {
		var box = $('[data-gp-co-error]', form);
		box.textContent = message || '';
		box.hidden = !message;
	}

	function clearErrors() {
		$$('[data-gp-err]', form).forEach(function (box) { setErr(box.getAttribute('data-gp-err'), ''); });
		showError('');
	}

	function amountValue() {
		var raw = latin(field('amount').value).replace(/[^\d]/g, '');
		return raw ? parseInt(raw, 10) : 0;
	}

	function updateTotal() {
		var total = $('[data-gp-co-total]', co);
		var payText = $('[data-gp-co-pay-text]', co);

		if (!current) { return; }

		if (isPaypal()) {
			total.textContent = '$' + PP.price;
			total.setAttribute('dir', 'ltr');
			payText.textContent = (TXT.pay || 'پرداخت') + ' با PayPal';
			return;
		}

		var amount = Math.max(amountValue(), 0) || current.price;

		total.removeAttribute('dir');
		total.textContent = money(amount) + ' ' + (TXT.toman || 'تومان');
		payText.textContent = (TXT.pay || 'پرداخت') + ' ' + money(amount) + ' ' + (TXT.toman || 'تومان');
	}

	function syncMethod() {
		var pp = isPaypal();
		var ship = current && current.shipping && !pp;

		$('[data-gp-co-amount]', co).hidden = pp;
		$('[data-gp-co-ship]', co).hidden = !ship;
		$('[data-gp-optional]', co).hidden = !pp;
		field('phone').required = !pp;
		updateTotal();
	}

	function fillCities() {
		var list = $('[data-gp-cities]', co);
		var cities = (CFG.cities || {})[field('province').value] || [];

		list.innerHTML = '';
		cities.forEach(function (city) {
			var opt = doc.createElement('option');
			opt.value = city;
			list.appendChild(opt);
		});
	}

	function saveForm() {
		var data = {};
		['name', 'phone', 'email', 'province', 'city', 'address', 'postcode'].forEach(function (n) { data[n] = field(n).value; });
		store.set('gp-buyer', data);
	}

	function restoreForm() {
		var data = store.get('gp-buyer');

		if (!data) { return; }

		Object.keys(data).forEach(function (n) {
			var el = field(n);
			if (el && !el.value && data[n]) { el.value = data[n]; }
		});

		fillCities();
	}

	function refreshNonce() {
		var body = new FormData();
		body.append('action', 'gp_po_nonce');

		return fetch(CFG.ajax, { method: 'POST', credentials: 'same-origin', body: body })
			.then(function (r) { return r.json(); })
			.then(function (json) {
				if (json && json.success && json.data && json.data.nonce) {
					CFG.nonce = json.data.nonce;
					nonceFresh = true;
				}
			})
			.catch(function () { /* keep the page nonce */ });
	}

	function openCheckout(key, opener) {
		var item = (CFG.editions || {})[key];

		if (!co || !item) { return; }

		current = item;
		form.reset();
		restoreForm();
		clearErrors();

		field('edition').value = key;

		var img = $('[data-gp-co-img]', co);
		img.src = item.thumb || item.image || '';
		img.hidden = !(item.thumb || item.image);

		$('[data-gp-co-en]', co).textContent = item.en || '';
		$('[data-gp-co-title]', co).textContent = item.fa || '';
		$('[data-gp-co-price]', co).textContent = item.priceFa || money(item.price);

		var ppCard = $('[data-gp-method-paypal]', co);

		if (ppCard) { ppCard.hidden = !(key === 'digital' && PP.enabled); }

		form.querySelector('input[name="method"][value="sepal"]').checked = true;

		var ppNote = $('[data-gp-pp-note]', co);

		if (ppNote) {
			ppNote.textContent = PP.enabled ? (PP.note || '') + ' — ' : '';

			if (PP.enabled) {
				var b = doc.createElement('bdi');
				b.setAttribute('dir', 'ltr');
				b.textContent = '$' + PP.price;
				ppNote.appendChild(b);
			}
		}

		field('amount').value = moneyLatin(item.price);
		$('[data-gp-amount-hint]', co).textContent = (TXT.min || 'حداقل') + ' ' + money(item.price) + ' ' + (TXT.toman || 'تومان') + (CFG.amountHelp ? ' — ' + CFG.amountHelp : '');

		syncMethod();
		openModal('checkout', opener);

		if (!nonceFresh) { refreshNonce(); }
	}

	function validate() {
		var errors = {};
		var pp = isPaypal();
		var name = field('name').value.trim();
		var phone = latin(field('phone').value).replace(/[^\d+]/g, '');
		var email = latin(field('email').value).trim();

		if (name.length < 3 || name.split(/\s+/).length < 2) { errors.name = TXT.name; }

		if (pp) {
			if (phone && phone.replace(/\D/g, '').length < 6) { errors.phone = TXT.phoneAny; }
		} else {
			var mobile = phone.replace(/^0098/, '0').replace(/^\+?98/, '0');
			if (/^9\d{9}$/.test(mobile)) { mobile = '0' + mobile; }
			if (!/^09\d{9}$/.test(mobile)) { errors.phone = TXT.phone; }
		}

		if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { errors.email = TXT.email; }

		if (current.shipping && !pp) {
			if (!field('province').value) { errors.province = TXT.province; }
			if (field('city').value.trim().length < 2) { errors.city = TXT.city; }
			if (latin(field('postcode').value).replace(/\D/g, '').length !== 10) { errors.postcode = TXT.postcode; }
			if (field('address').value.trim().length < 10) { errors.address = TXT.address; }
		}

		if (!pp && amountValue() < current.price) { errors.amount = TXT.amount; }

		return errors;
	}

	function focusFirstError(errors) {
		var order = ['name', 'phone', 'email', 'province', 'city', 'address', 'postcode', 'amount'];

		for (var i = 0; i < order.length; i++) {
			if (errors[order[i]]) {
				var el = field(order[i]);
				if (el && el.focus) {
					el.focus();
					el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
				}
				return;
			}
		}
	}

	function submitCheckout(retried) {
		if (paying || !current) { return; }

		clearErrors();

		if (!CFG.open) {
			showError(TXT.closed);
			return;
		}

		var errors = validate();

		if (Object.keys(errors).length) {
			Object.keys(errors).forEach(function (k) { setErr(k, errors[k]); });
			focusFirstError(errors);
			return;
		}

		saveForm();

		var pp = isPaypal();
		var payBtn = $('[data-gp-co-pay]', co);
		var payText = $('[data-gp-co-pay-text]', co);
		var body = new FormData(form);

		body.set('action', pp ? 'gp_preorder_paypal' : 'gp_po_checkout');
		body.set('nonce', CFG.nonce || '');
		body.set('phone', latin(field('phone').value));
		body.set('postcode', latin(field('postcode').value));
		body.set('amount', String(amountValue()));
		body.set('size', '');

		paying = true;
		payBtn.disabled = true;
		payBtn.classList.add('is-busy');
		payText.textContent = pp ? TXT.connectPP : TXT.connect;

		var reset = function () {
			paying = false;
			payBtn.disabled = false;
			payBtn.classList.remove('is-busy');
			updateTotal();
		};

		fetch(CFG.ajax, { method: 'POST', credentials: 'same-origin', body: body })
			.then(function (response) {
				return response.text().then(function (text) {
					try { return JSON.parse(text); } catch (err) { return null; }
				});
			})
			.then(function (json) {
				if (json && json.success && json.data && json.data.redirect) {
					window.location.href = json.data.redirect;
					return;
				}

				reset();

				var data = (json && json.data) || {};

				if (data.code === 'nonce' && !retried) {
					refreshNonce().then(function () { submitCheckout(true); });
					return;
				}

				if (data.fields) {
					Object.keys(data.fields).forEach(function (k) { setErr(k, data.fields[k]); });
					focusFirstError(data.fields);
				}

				showError(data.message || TXT.generic);
			})
			.catch(function () {
				reset();
				showError(TXT.offline);
			});
	}

	if (form) {
		$$('[data-gp-buy]').forEach(function (btn) {
			btn.addEventListener('click', function () { openCheckout(btn.getAttribute('data-gp-buy'), btn); });
		});

		form.addEventListener('change', function (e) {
			if (e.target.name === 'method') { syncMethod(); }
			if (e.target.name === 'province') { fillCities(); setErr('province', ''); }
		});

		form.addEventListener('input', function (e) {
			var t = e.target;

			if (t.name === 'phone' || t.name === 'postcode') {
				var clean = latin(t.value);
				if (clean !== t.value) { t.value = clean; }
			}

			if (t.name === 'amount') {
				var digits = latin(t.value).replace(/[^\d]/g, '');
				t.value = digits ? moneyLatin(parseInt(digits, 10)) : '';
				updateTotal();
			}

			if (t.name) { setErr(t.name, ''); }
		});

		form.addEventListener('submit', function (e) {
			e.preventDefault();
			submitCheckout(false);
		});
	}

	// Coming back from the bank page through the back button.
	window.addEventListener('pageshow', function (e) {
		if (e.persisted && paying && co) {
			paying = false;
			var payBtn = $('[data-gp-co-pay]', co);
			payBtn.disabled = false;
			payBtn.classList.remove('is-busy');
			updateTotal();
		}
	});

	/* -------------------------------------------------------- result -- */

	(function showResult() {
		var params;

		try { params = new URL(window.location.href).searchParams; } catch (e) { return; }

		var status = params.get('gp_result');
		var el = modal('result');

		if (!status || !el) { return; }

		status = ['success', 'failed', 'pending'].indexOf(status) > -1 ? status : 'failed';

		var panel = $('.gp-result', el);
		var titles = { success: 'پرداخت موفق', failed: 'پرداخت ناموفق', pending: 'در انتظار بررسی' };
		var kickers = { success: 'PAYMENT COMPLETE', failed: 'PAYMENT FAILED', pending: 'PENDING' };
		var code = (params.get('code') || '').replace(/[^A-Za-z0-9-]/g, '');
		var ref = (params.get('ref') || '').replace(/[^A-Za-z0-9_\-/.+=]/g, '').slice(0, 80);
		var tpl = $('template[data-gp-icon="' + status + '"]', el);
		var iconBox = $('[data-gp-result-icon]', el);

		panel.classList.add('is-' + status);
		iconBox.innerHTML = '';
		if (tpl && tpl.content) { iconBox.appendChild(tpl.content.cloneNode(true)); }

		$('[data-gp-result-title]', el).textContent = titles[status];
		$('[data-gp-result-kicker]', el).textContent = kickers[status];
		$('[data-gp-result-text]', el).textContent = TXT[status] || '';
		$('[data-gp-result-code]', el).textContent = code;
		$('[data-gp-result-codebox]', el).hidden = !code || status === 'failed';
		$('[data-gp-result-ref]', el).textContent = ref;
		$('[data-gp-result-refbox]', el).hidden = !ref;

		// Clean the address so a refresh doesn't show the result again.
		if (window.history && window.history.replaceState) {
			var url = new URL(window.location.href);
			['gp_result', 'code', 'ref'].forEach(function (k) { url.searchParams.delete(k); });
			window.history.replaceState(null, '', url.pathname + url.search + url.hash);
		}

		openModal('result');
	})();

	doc.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-gp-copy]');

		if (!btn) { return; }

		var code = $('[data-gp-result-code]').textContent;
		var label = btn.querySelector('span');
		var done = function () {
			if (!label) { return; }
			var old = label.textContent;
			label.textContent = TXT.copied || 'کپی شد';
			window.setTimeout(function () { label.textContent = old; }, 1800);
		};

		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(code).then(done, done);
		} else {
			var area = doc.createElement('textarea');
			area.value = code;
			doc.body.appendChild(area);
			area.select();
			try { doc.execCommand('copy'); } catch (err) { /* nothing else to try */ }
			area.remove();
			done();
		}
	});
})();
