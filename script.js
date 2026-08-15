(function () {
  "use strict";

  var CONTACT_API = "/api/send-telegram";

  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var IS_DESKTOP = window.matchMedia("(pointer: fine)").matches;
  var IS_MOBILE = window.matchMedia("(max-width: 768px)").matches;

  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);

  function initLenis() {
    if (REDUCED_MOTION || typeof Lenis === "undefined") return null;

    var lenis = new Lenis({
      duration: 1.15,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });

    window.__lenis = lenis;
    return lenis;
  }

  function scrollToTarget(target) {
    if (window.__lenis) {
      window.__lenis.scrollTo(target, { offset: -90, duration: 1.3 });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function initAnchorLinks() {
    document.querySelectorAll("[data-lenis-link]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        var href = link.getAttribute("href");
        if (!href || href.charAt(0) !== "#") return;
        var target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        scrollToTarget(target);
      });
    });

    var backToTop = document.getElementById("back-to-top");
    if (backToTop) {
      backToTop.addEventListener("click", function () {
        if (window.__lenis) window.__lenis.scrollTo(0, { duration: 1.4 });
        else window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  function initCursor() {
    if (!IS_DESKTOP) return;
    document.documentElement.classList.add("has-custom-cursor");

    var dot = document.querySelector(".cursor-dot");
    var ring = document.querySelector(".cursor-ring");
    if (!dot || !ring) return;

    var dotX = gsap.quickTo(dot, "x", { duration: 0.1, ease: "power3" });
    var dotY = gsap.quickTo(dot, "y", { duration: 0.1, ease: "power3" });
    var ringX = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" });
    var ringY = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });

    window.addEventListener("mousemove", function (e) {
      dotX(e.clientX); dotY(e.clientY);
      ringX(e.clientX); ringY(e.clientY);
    });

    window.addEventListener("mousedown", function () { ring.classList.add("cursor-active"); });
    window.addEventListener("mouseup", function () { ring.classList.remove("cursor-active"); });

    document.querySelectorAll("a, button, .magnetic, .project-card, .cert-thumb, input, textarea").forEach(function (el) {
      el.addEventListener("mouseenter", function () { ring.classList.add("cursor-hover"); });
      el.addEventListener("mouseleave", function () { ring.classList.remove("cursor-hover"); });
    });
  }

  function initMagnetic() {
    if (!IS_DESKTOP) return;
    document.querySelectorAll(".magnetic").forEach(function (el) {
      var strength = 0.35;
      el.addEventListener("mousemove", function (e) {
        var bounds = el.getBoundingClientRect();
        var relX = e.clientX - bounds.left - bounds.width / 2;
        var relY = e.clientY - bounds.top - bounds.height / 2;
        gsap.to(el, { x: relX * strength, y: relY * strength, duration: 0.6, ease: "power3.out" });
      });
      el.addEventListener("mouseleave", function () {
        gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.4)" });
      });
    });
  }

  function initHeroScene() {
    var canvas = document.getElementById("hero-canvas");
    var heroSection = document.getElementById("hero");
    if (!canvas || !heroSection || typeof THREE === "undefined") return;

    var width = heroSection.clientWidth;
    var height = heroSection.clientHeight;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.z = 42;

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);

    var COUNT = REDUCED_MOTION ? 0 : (IS_MOBILE ? 70 : 170);
    var FIELD_X = 56, FIELD_Y = 32, FIELD_Z = 26;
    var MAX_DIST = IS_MOBILE ? 15 : 19;

    var positions = new Float32Array(COUNT * 3);
    var velocities = [];
    for (var i = 0; i < COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * FIELD_X;
      positions[i * 3 + 1] = (Math.random() - 0.5) * FIELD_Y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * FIELD_Z;
      velocities.push({
        x: (Math.random() - 0.5) * 0.02,
        y: (Math.random() - 0.5) * 0.015,
        z: (Math.random() - 0.5) * 0.012,
      });
    }

    var pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    var pointsMat = new THREE.PointsMaterial({
      color: 0xd6ff3e,
      size: 0.5,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    var points = new THREE.Points(pointsGeo, pointsMat);
    scene.add(points);

    var maxSegments = COUNT * 12;
    var linePositions = new Float32Array(Math.max(maxSegments, 1) * 2 * 3);
    var lineGeo = new THREE.BufferGeometry();
    var lineAttr = new THREE.BufferAttribute(linePositions, 3);
    lineAttr.setUsage(THREE.DynamicDrawUsage);
    lineGeo.setAttribute("position", lineAttr);
    var lineMat = new THREE.LineBasicMaterial({
      color: 0xd6ff3e,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
    });
    var lines = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(lines);

    var mouseNDC = new THREE.Vector2(-9, -9);
    var raycaster = new THREE.Raycaster();
    var plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    var mouseWorld = new THREE.Vector3();
    var mouseActive = false;

    heroSection.addEventListener("mousemove", function (e) {
      var rect = heroSection.getBoundingClientRect();
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNDC.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseActive = true;
    });
    heroSection.addEventListener("mouseleave", function () { mouseActive = false; });

    var isVisible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        isVisible = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(heroSection);
    }

    var clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      if (!isVisible || COUNT === 0) {
        if (COUNT === 0) renderer.render(scene, camera);
        return;
      }

      raycaster.setFromCamera(mouseNDC, camera);
      raycaster.ray.intersectPlane(plane, mouseWorld);

      var pos = pointsGeo.attributes.position.array;
      for (var p = 0; p < COUNT; p++) {
        var ix = p * 3;
        pos[ix] += velocities[p].x;
        pos[ix + 1] += velocities[p].y;
        pos[ix + 2] += velocities[p].z;

        if (Math.abs(pos[ix]) > FIELD_X / 2) velocities[p].x *= -1;
        if (Math.abs(pos[ix + 1]) > FIELD_Y / 2) velocities[p].y *= -1;
        if (Math.abs(pos[ix + 2]) > FIELD_Z / 2) velocities[p].z *= -1;

        if (mouseActive) {
          var dx = pos[ix] - mouseWorld.x;
          var dy = pos[ix + 1] - mouseWorld.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < 50) {
            var f = ((50 - d2) / 50) * 0.035;
            pos[ix] += dx * f;
            pos[ix + 1] += dy * f;
          }
        }
      }
      pointsGeo.attributes.position.needsUpdate = true;

      var v = 0;
      var limit = linePositions.length - 6;
      for (var a = 0; a < COUNT; a++) {
        var ax = a * 3;
        for (var b = a + 1; b < COUNT; b++) {
          var bx = b * 3;
          var ddx = pos[ax] - pos[bx];
          var ddy = pos[ax + 1] - pos[bx + 1];
          var ddz = pos[ax + 2] - pos[bx + 2];
          var dist = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
          if (dist < MAX_DIST && v < limit) {
            linePositions[v++] = pos[ax];   linePositions[v++] = pos[ax + 1]; linePositions[v++] = pos[ax + 2];
            linePositions[v++] = pos[bx];   linePositions[v++] = pos[bx + 1]; linePositions[v++] = pos[bx + 2];
          }
        }
      }
      lineGeo.attributes.position.needsUpdate = true;
      lineGeo.setDrawRange(0, v / 3);

      var t = clock.getElapsedTime();
      points.rotation.y = t * 0.02;
      lines.rotation.y = t * 0.02;

      renderer.render(scene, camera);
    }
    animate();

    function syncSize() {
      var w = heroSection.clientWidth, h = heroSection.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    window.addEventListener("resize", debounce(syncSize, 200));

    requestAnimationFrame(function () { requestAnimationFrame(syncSize); });
  }

  function runIntro() {
    var preloader = document.getElementById("preloader");
    var counterEl = document.getElementById("preloader-count");
    var lineInners = gsap.utils.toArray(".hero-title .line-inner");
    var heroFades = gsap.utils.toArray(".hero-fade");

    gsap.set(lineInners, { yPercent: 110 });
    gsap.set(heroFades, { autoAlpha: 0, y: 20 });

    if (REDUCED_MOTION) {
      if (preloader) preloader.style.display = "none";
      gsap.set(lineInners, { yPercent: 0 });
      gsap.set(heroFades, { autoAlpha: 1, y: 0 });
      return;
    }

    var progress = { val: 0 };
    var tl = gsap.timeline();

    tl.to(progress, {
      val: 100,
      duration: 1.3,
      ease: "power2.inOut",
      onUpdate: function () {
        if (counterEl) counterEl.textContent = String(Math.floor(progress.val)).padStart(3, "0");
      },
    })
      .to(preloader, { yPercent: -100, duration: 0.9, ease: "power4.inOut" }, "+=0.1")
      .set(preloader, { display: "none" })
      .to(lineInners, { yPercent: 0, duration: 1, stagger: 0.12, ease: "power4.out" }, "-=0.5")
      .to(heroFades, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "power3.out" }, "-=0.6");
  }

  function initMobileMenu() {
    var toggle = document.getElementById("menu-toggle");
    var menu = document.getElementById("mobile-menu");
    if (!toggle || !menu) return;

    var open = false;
    var links = menu.querySelectorAll("a");
    gsap.set(links, { yPercent: 120, autoAlpha: 0 });

    function openMenu() {
      open = true;
      toggle.classList.add("is-open");
      menu.classList.remove("pointer-events-none");
      if (window.__lenis) window.__lenis.stop();
      gsap.to(menu, { autoAlpha: 1, duration: 0.4, ease: "power2.out" });
      gsap.to(links, { yPercent: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, ease: "power4.out", delay: 0.1 });
    }
    function closeMenu() {
      open = false;
      toggle.classList.remove("is-open");
      if (window.__lenis) window.__lenis.start();
      gsap.to(links, { yPercent: 120, autoAlpha: 0, duration: 0.35, stagger: 0.03, ease: "power2.in" });
      gsap.to(menu, {
        autoAlpha: 0, duration: 0.4, ease: "power2.in", delay: 0.1,
        onComplete: function () { menu.classList.add("pointer-events-none"); },
      });
    }

    toggle.addEventListener("click", function () { open ? closeMenu() : openMenu(); });
    menu.querySelectorAll("[data-menu-link]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        var href = a.getAttribute("href");
        var target = href && href.charAt(0) === "#" ? document.querySelector(href) : null;
        e.preventDefault();
        closeMenu();
        if (target) scrollToTarget(target);
      });
    });
  }

  function initScrollReveals() {
    // Kartochkalar alohida (pastda, guruh bo'lib) animatsiya qilinadi —
    // shuning uchun ularni umumiy .reveal-up ro'yxatidan chiqarib tashlaymiz,
    // aks holda ikki marta animatsiya qilinib, miltillab qoladi.
    gsap.utils
      .toArray(".reveal-up:not(.project-card):not(.cert-card)")
      .forEach(function (el) {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 46 },
          {
            autoAlpha: 1, y: 0, duration: 1, ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 85%", toggleActions: "play none none reverse" },
          }
        );
      });

    // DIQQAT 1: bu yerda ataylab "autoAlpha" EMAS, "opacity" ishlatilgan.
    // autoAlpha qo'shimcha ravishda visibility:hidden qo'yadi, brauzer esa
    // yashirin elementdagi loading="lazy" rasmlarni YUKLAMAYDI — natijada
    // kartochka ochilgandan keyingina rasm yuklanib, bo'sh joy ko'rinib qoladi.
    //
    // DIQQAT 2: ScrollTrigger.batch ishlatilmaydi. batch faqat element ekranga
    // KIRGANDA ishlaydi; agar sahifa allaqachon pastga skroll qilingan holda
    // ochilsa (".../#certificates" havolasi yoki sahifani o'rtasidan yangilash),
    // kartochkalar butunlay ko'rinmay qolardi. fromTo + scrollTrigger esa
    // bunday holatda ham to'g'ri ishlaydi.
    [".project-card", ".cert-card"].forEach(function (selector) {
      gsap.utils.toArray(selector).forEach(function (card, i) {
        gsap.fromTo(
          card,
          { opacity: 0, y: 40 },
          {
            opacity: 1, y: 0, duration: 0.75, ease: "power3.out",
            delay: (i % 3) * 0.08, // qator ichida ketma-ket chiqish effekti
            scrollTrigger: { trigger: card, start: "top 92%", once: true },
          }
        );
      });
    });
  }

  function initCounters() {
    gsap.utils.toArray(".counter").forEach(function (el) {
      var target = parseFloat(el.getAttribute("data-count")) || 0;
      var proxy = { val: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: "top 85%",
        once: true,
        onEnter: function () {
          gsap.to(proxy, {
            val: target,
            duration: 1.5,
            ease: "power2.out",
            onUpdate: function () { el.textContent = Math.floor(proxy.val); },
          });
        },
      });
    });
  }

  function initHorizontalExperience() {
    var pinWrap = document.querySelector(".exp-pin");
    var track = document.querySelector(".exp-track");
    if (!pinWrap || !track) return;

    if (REDUCED_MOTION) return; 

    var mm = gsap.matchMedia();

    mm.add("(min-width: 640px)", function () {
      var getScrollAmount = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };

      var tween = gsap.to(track, { x: function () { return -getScrollAmount(); }, ease: "none" });

      var st = ScrollTrigger.create({
        trigger: "#experience",
        start: "top top",
        end: function () { return "+=" + getScrollAmount(); },
        pin: true,
        animation: tween,
        scrub: 1,
        invalidateOnRefresh: true,
      });

      return function () { st.kill(); tween.kill(); };
    });
  }

  function initCertLightbox() {
    var lb = document.getElementById("cert-lightbox");
    if (!lb) return;

    var img = document.getElementById("cert-lightbox-img");
    var caption = document.getElementById("cert-lightbox-caption");
    var closeBtn = lb.querySelector(".cert-lightbox__close");
    var lastFocused = null;

    function onKeydown(e) {
      if (e.key === "Escape") closeLightbox();
    }

    function openLightbox(src, title) {
      lastFocused = document.activeElement;
      img.setAttribute("src", src);
      img.setAttribute("alt", title);
      caption.textContent = title;

      lb.hidden = false;
      requestAnimationFrame(function () { lb.classList.add("is-open"); });

      if (window.__lenis) window.__lenis.stop();
      document.addEventListener("keydown", onKeydown);
      closeBtn.focus();
    }

    function closeLightbox() {
      lb.classList.remove("is-open");
      if (window.__lenis) window.__lenis.start();
      document.removeEventListener("keydown", onKeydown);

      setTimeout(function () {
        lb.hidden = true;
        img.setAttribute("src", "");
        if (lastFocused && lastFocused.focus) lastFocused.focus();
      }, 300);
    }

    document.querySelectorAll(".cert-thumb").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openLightbox(
          btn.getAttribute("data-cert-src"),
          btn.getAttribute("data-cert-title") || ""
        );
      });
    });

    closeBtn.addEventListener("click", closeLightbox);
    lb.addEventListener("click", function (e) {
      if (e.target === lb) closeLightbox();
    });
  }

  function initSkillsField() {
    var field = document.getElementById("skills-field");
    var tags = gsap.utils.toArray(".skill-tag");
    if (!field || !tags.length) return;

    var items = [];

    function layout() {
      var rect = field.getBoundingClientRect();
      var cols = Math.ceil(Math.sqrt(tags.length * (rect.width / Math.max(rect.height, 1))));
      cols = Math.max(cols, 2);
      var rows = Math.ceil(tags.length / cols);
      var cellW = rect.width / cols;
      var cellH = rect.height / rows;
      var margin = 10;

      items = tags.map(function (tag, i) {
        var tagRect = tag.getBoundingClientRect();
        var halfW = tagRect.width / 2;
        var halfH = tagRect.height / 2;

        var col = i % cols;
        var row = Math.floor(i / cols);
        var baseX = col * cellW + cellW / 2 + (Math.random() - 0.5) * cellW * 0.5;
        var baseY = row * cellH + cellH / 2 + (Math.random() - 0.5) * cellH * 0.5;

        var minX = halfW + margin, maxX = rect.width - halfW - margin;
        var minY = halfH + margin, maxY = rect.height - halfH - margin;
        if (minX < maxX) baseX = Math.min(Math.max(baseX, minX), maxX);
        if (minY < maxY) baseY = Math.min(Math.max(baseY, minY), maxY);

        gsap.set(tag, { position: "absolute", left: 0, top: 0, xPercent: -50, yPercent: -50, x: baseX, y: baseY });
        return {
          el: tag, baseX: baseX, baseY: baseY, x: baseX, y: baseY, vx: 0, vy: 0,
          phase: Math.random() * Math.PI * 2,
          speed: 0.3 + Math.random() * 0.3,
          halfW: halfW, halfH: halfH,
        };
      });
    }

    requestAnimationFrame(function () { requestAnimationFrame(layout); });

    if (REDUCED_MOTION) return; 

    var mouseX = -9999, mouseY = -9999;
    field.addEventListener("mousemove", function (e) {
      var rect = field.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    });
    field.addEventListener("mouseleave", function () { mouseX = -9999; mouseY = -9999; });
    field.addEventListener("touchmove", function (e) {
      if (!e.touches || !e.touches[0]) return;
      var rect = field.getBoundingClientRect();
      mouseX = e.touches[0].clientX - rect.left;
      mouseY = e.touches[0].clientY - rect.top;
    }, { passive: true });

    var clock = { t: 0 };
    gsap.ticker.add(function (_time, deltaMs) {
      if (!items.length) return; 
      clock.t += (deltaMs || 16) * 0.001;
      items.forEach(function (item) {
        var driftX = item.baseX + Math.sin(clock.t * item.speed + item.phase) * 14;
        var driftY = item.baseY + Math.cos(clock.t * item.speed * 0.8 + item.phase) * 14;

        var ax = (driftX - item.x) * 0.02;
        var ay = (driftY - item.y) * 0.02;

        var dx = item.x - mouseX, dy = item.y - mouseY;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < 110) {
          var force = ((110 - dist) / 110) * 2.4;
          ax += (dx / dist) * force;
          ay += (dy / dist) * force;
        }

        item.vx = (item.vx + ax) * 0.88;
        item.vy = (item.vy + ay) * 0.88;
        item.x += item.vx;
        item.y += item.vy;

        var fw = field.clientWidth, fh = field.clientHeight;
        var minX = item.halfW + 10, maxX = fw - item.halfW - 10;
        var minY = item.halfH + 10, maxY = fh - item.halfH - 10;
        if (minX < maxX) item.x = Math.min(Math.max(item.x, minX), maxX);
        if (minY < maxY) item.y = Math.min(Math.max(item.y, minY), maxY);

        gsap.set(item.el, { x: item.x, y: item.y });
      });
    });

    window.addEventListener("resize", debounce(layout, 250));
  }

  function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form) return;

    var btn = form.querySelector('button[type="submit"]');
    var statusEl = document.getElementById("form-status");

    function fieldValue(fieldName) {
      var el = form.elements[fieldName];
      return el && typeof el.value === "string" ? el.value.trim() : "";
    }

    function setStatus(text, kind) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.classList.remove("is-error", "is-ok");
      if (kind) statusEl.classList.add(kind);
      statusEl.classList.toggle("is-visible", Boolean(text));
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      btn.disabled = true;
      btn.classList.add("is-loading");
      setStatus("Yuborilmoqda...", null);

      fetch(CONTACT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fieldValue("name"),
          email: fieldValue("email"),
          message: fieldValue("message"),
          website: fieldValue("website"), 
        }),
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { ok: res.ok, status: res.status, data: data };
          });
        })
        .then(function (result) {
          if (result.ok && result.data && result.data.ok) {
            btn.classList.add("is-success");
            setStatus("Xabaringiz yuborildi. Tez orada bog'lanaman.", "is-ok");
            form.reset();
            setTimeout(function () { btn.classList.remove("is-success"); }, 2600);
          } else {
            setStatus(
              (result.data && result.data.error) ||
                "Xabar yuborilmadi. Iltimos keyinroq urinib ko'ring.",
              "is-error"
            );
          }
        })
        .catch(function () {
          setStatus("Aloqa xatosi. Internetni tekshirib, qayta urinib ko'ring.", "is-error");
        })
        .then(function () {
          btn.disabled = false;
          btn.classList.remove("is-loading");
        });
    });
  }

  function initClock() {
    var el = document.getElementById("clock");
    if (!el) return;
    var formatter = new Intl.DateTimeFormat("uz-UZ", {
      timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    });
    function tick() { el.textContent = "Namangan, UZ — " + formatter.format(new Date()); }
    tick();
    setInterval(tick, 1000);
  }

  function debounce(fn, wait) {
    var timer;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  function safe(name, fn) {
    try {
      fn();
    } catch (err) {
      console.error("[portfolio] " + name + " failed:", err);
    }
  }

  function init() {
    safe("initLenis", initLenis);
    safe("initAnchorLinks", initAnchorLinks);
    safe("initCursor", initCursor);
    safe("initMagnetic", initMagnetic);
    safe("initHeroScene", initHeroScene);
    safe("runIntro", runIntro);
    safe("initMobileMenu", initMobileMenu);
    safe("initScrollReveals", initScrollReveals);
    safe("initCounters", initCounters);
    safe("initHorizontalExperience", initHorizontalExperience);
    safe("initCertLightbox", initCertLightbox);
    safe("initSkillsField", initSkillsField);
    safe("initContactForm", initContactForm);
    safe("initClock", initClock);

    window.addEventListener("resize", debounce(function () {
      if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
    }, 250));

    if (typeof ScrollTrigger !== "undefined") {
      setTimeout(function () { ScrollTrigger.refresh(); }, 400);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
