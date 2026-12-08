/* ==========================================================================
   دورهمی — منطق نمونه اولیه تعاملی (سمت مرورگر)
   توجه: ذخیره‌سازی صرفاً با localStorage و برای نمایش و آزمون رابط است.
   هیچ اطلاعات واقعی یا حساسی در این نمونه نباید ذخیره شود.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "dorehami_mvp_demo_state_v1";
  const DATA = window.DOREHAMI_DATA;

  let state = loadState();
  let currentView = "explore";
  let currentDashTab = "participant";
  let selectedCategory = "";
  let wizardStep = 1;
  let lastFocusedEl = null;

  /* -------------------- ابزارک‌های کمکی -------------------- */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.venues)) {
          // مهاجرت نرم از داده‌های نمایشی نسخهٔ قبلی؛ اطلاعات رویداد و مکان حفظ می‌شود.
          if (!Array.isArray(parsed.groups)) {
            const defaults = DATA.createInitialState();
            parsed.groups = parsed.events.length || parsed.venues.length ? defaults.groups : [];
          }
          if (!Array.isArray(parsed.groupRequests)) parsed.groupRequests = [];
          return parsed;
        }
      }
    } catch (e) {
      // اگر localStorage در دسترس نبود، با حالت حافظه کار می‌کنیم
    }
    return DATA.createInitialState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // خطای سهمیه یا محدودیت مرورگر
    }
    updateReportsBadge();
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toFaDigits(value) {
    const map = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
    return String(value ?? "").replace(/\d/g, (d) => map[Number(d)]);
  }

  function formatToman(amount) {
    if (!amount || Number(amount) <= 0) return "رایگان";
    const formatted = Number(amount).toLocaleString("en-US");
    return `${toFaDigits(formatted)} تومان`;
  }

  function getCategory(id) {
    return DATA.CATEGORIES.find((c) => c.id === id) || DATA.CATEGORIES[0];
  }

  function showToast(message) {
    const region = document.getElementById("toast-region");
    const el = document.createElement("div");
    const text = document.createElement("span");
    const close = document.createElement("button");

    el.className = "toast";
    text.className = "toast-message";
    text.textContent = message;
    close.className = "toast-close";
    close.type = "button";
    close.setAttribute("aria-label", "بستن پیام");
    close.textContent = "×";
    close.addEventListener("click", () => el.remove(), { once: true });

    el.append(text, close);
    region.replaceChildren(el);
  }

  function addAudit(action) {
    state.auditLog.unshift({
      time: "اکنون (آزمایشی)",
      action
    });
    if (state.auditLog.length > 30) state.auditLog.pop();
  }

  /* -------------------- تنظیمات ظاهر و دسترس‌پذیری -------------------- */
  function applyPreferences() {
    const prefs = state.preferences || {
      theme: "light",
      fontSize: "md",
      contrast: "normal",
      reducedMotion: false
    };
    const root = document.documentElement;
    root.setAttribute("data-theme", prefs.theme);
    root.setAttribute("data-font-size", prefs.fontSize);
    root.setAttribute("data-contrast", prefs.contrast);
    root.setAttribute("data-reduced-motion", String(Boolean(prefs.reducedMotion)));

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", prefs.theme === "dark" ? "#1a1916" : "#f5efe5");
    }

    const icon = document.getElementById("theme-icon");
    const label = document.getElementById("theme-label");
    if (prefs.theme === "dark") {
      icon.textContent = "🌙";
      label.textContent = "تاریک";
    } else {
      icon.textContent = "☀️";
      label.textContent = "روشن";
    }

    document.querySelectorAll("[data-font]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.font === prefs.fontSize));
    });
    document
      .getElementById("btn-contrast-toggle")
      .setAttribute("aria-pressed", String(prefs.contrast === "high"));
    document
      .getElementById("btn-motion-toggle")
      .setAttribute("aria-pressed", String(Boolean(prefs.reducedMotion)));
  }

  /* -------------------- ناوبری -------------------- */
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.hidden = sec.id !== `view-${viewName}`;
    });
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      if (btn.classList.contains("nav-btn") || btn.classList.contains("mobile-nav-btn")) {
        if (btn.dataset.nav === viewName) {
          btn.setAttribute("aria-current", "page");
        } else {
          btn.removeAttribute("aria-current");
        }
      }
    });

    if (viewName === "explore") renderEvents();
    if (viewName === "groups") renderGroups();
    if (viewName === "venues") renderVenues();
    if (viewName === "create") populateWizardSelects();
    if (viewName === "dashboard") renderDashboard();
    if (viewName === "moderation") renderModeration();

    window.scrollTo({ top: 0, behavior: state.preferences.reducedMotion ? "auto" : "smooth" });
  }

  function updateReportsBadge() {
    const pendingCount = state.reports.filter((r) => r.status === "pending").length;
    const badge = document.getElementById("nav-reports-count");
    if (badge) {
      badge.textContent = toFaDigits(pendingCount);
      badge.hidden = pendingCount === 0;
    }
  }

  /* -------------------- پر کردن گزینه‌های فیلتر و فرم -------------------- */
  function initSelectOptions() {
    const citySelects = ["filter-city", "venue-filter-city", "evt-city", "group-filter-city"];
    citySelects.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const keepFirst = id !== "evt-city";
      el.innerHTML = keepFirst ? '<option value="">همه شهرها</option>' : "";
      DATA.CITIES.forEach((city) => {
        const opt = document.createElement("option");
        opt.value = city;
        opt.textContent = city;
        el.appendChild(opt);
      });
    });

    const langSelects = ["filter-language", "evt-language"];
    langSelects.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = id === "filter-language" ? '<option value="">همه زبان‌ها</option>' : "";
      DATA.LANGUAGES.forEach((lang) => {
        const opt = document.createElement("option");
        opt.value = lang;
        opt.textContent = lang;
        el.appendChild(opt);
      });
    });

    const catSelect = document.getElementById("evt-category");
    if (catSelect) {
      catSelect.innerHTML = "";
      DATA.CATEGORIES.forEach((cat) => {
        const opt = document.createElement("option");
        opt.value = cat.id;
        opt.textContent = `${cat.icon} ${cat.label}`;
        catSelect.appendChild(opt);
      });
    }

    renderCategoryStrip();
    populateWizardSelects();
  }

  function populateWizardSelects() {
    const venueSelect = document.getElementById("evt-venue-id");
    if (!venueSelect) return;
    venueSelect.innerHTML = "";
    if (state.venues.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "هیچ مکانی ثبت نشده است";
      venueSelect.appendChild(opt);
      return;
    }
    state.venues.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.id;
      opt.textContent = `${v.name} — ${v.city} (ظرفیت ${toFaDigits(v.capacity)} نفر)`;
      venueSelect.appendChild(opt);
    });
  }

  function renderCategoryStrip() {
    const strip = document.getElementById("category-strip");
    const chips = [
      { id: "", label: "همه دسته‌ها", icon: "✨" },
      ...DATA.CATEGORIES
    ];
    strip.innerHTML = chips
      .map(
        (c) => `
      <button type="button" class="cat-chip" data-cat-id="${escapeHtml(c.id)}" aria-pressed="${
          selectedCategory === c.id
        }">
        <span aria-hidden="true">${c.icon}</span>
        <span>${escapeHtml(c.label)}</span>
      </button>
    `
      )
      .join("");
  }

  /* -------------------- رندر صفحه کاوش رویدادها -------------------- */
  function getEffectiveStatus(evt) {
    if (evt.status === "published" && evt.registeredCount >= evt.capacity) {
      return "full";
    }
    return evt.status;
  }

  function renderEvents() {
    const q = document.getElementById("filter-search").value.trim().toLowerCase();
    const city = document.getElementById("filter-city").value;
    const lang = document.getElementById("filter-language").value;
    const price = document.getElementById("filter-price").value;
    const statusFilter = document.getElementById("filter-status").value;
    const familyOnly = document.getElementById("filter-family-only").checked;

    const disclaimerEl = document.getElementById("category-disclaimer");
    const activeCat = DATA.CATEGORIES.find((c) => c.id === selectedCategory);
    if (activeCat && activeCat.disclaimer) {
      disclaimerEl.textContent = `یادآوری درباره «${activeCat.label}»: ${activeCat.disclaimer}`;
      disclaimerEl.hidden = false;
    } else {
      disclaimerEl.hidden = true;
    }

    const filtered = state.events.filter((evt) => {
      if (evt.status === "draft") return false;
      const effStatus = getEffectiveStatus(evt);
      if (selectedCategory && evt.categoryId !== selectedCategory) return false;
      if (city && evt.city !== city) return false;
      if (lang && evt.language !== lang) return false;
      if (price && evt.priceType !== price) return false;
      if (statusFilter && effStatus !== statusFilter) return false;
      if (familyOnly && !evt.isFamilyFriendly) return false;
      if (q) {
        const hay = `${evt.title} ${evt.summary} ${evt.city} ${evt.area} ${evt.hostName} ${evt.venueName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // ترتیب شفاف: آگهی معرفی‌شده با برچسب روشن جدا می‌شود و بقیه بر اساس زمان/وضعیت نمایش می‌یابند
    const sorted = [...filtered].sort((a, b) => Number(Boolean(b.promoted)) - Number(Boolean(a.promoted)));

    document.getElementById("results-count").textContent = `${toFaDigits(sorted.length)} رویداد یافت شد`;

    const grid = document.getElementById("events-grid");
    if (sorted.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p><strong>هیچ رویدادی با فیلترهای فعلی پیدا نشد.</strong></p>
          <p>می‌توانید فیلترها را بازنشانی کنید یا اولین رویداد این موضوع را خودتان بسازید.</p>
          <button type="button" class="btn btn-primary" data-nav="create">ساخت رویداد جدید</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = sorted
      .map((evt) => {
        const cat = getCategory(evt.categoryId);
        const effStatus = getEffectiveStatus(evt);
        const remaining = Math.max(0, evt.capacity - evt.registeredCount);
        const isRegistered = state.registrations.some(
          (r) => r.eventId === evt.id && r.userId === state.user.id && r.status !== "cancelled"
        );
        const statusClass =
          effStatus === "published"
            ? "badge-published"
            : effStatus === "pending_venue"
            ? "badge-pending"
            : "badge-full";

        const priceLabel =
          evt.priceType === "free"
            ? "رایگان"
            : evt.priceType === "venue_order"
            ? "رایگان + سفارش مکان"
            : formatToman(evt.priceToman);

        return `
        <article class="card ${evt.promoted ? "card-promoted" : ""}">
          <div class="card-cover cover-tone-${escapeHtml(cat.tone)}">
            <div class="card-badges">
              <span class="badge badge-cat"><span aria-hidden="true">${cat.icon}</span> ${escapeHtml(cat.label)}</span>
              <span class="badge ${statusClass}">${escapeHtml(DATA.STATUS_LABELS[effStatus] || effStatus)}</span>
              ${
                evt.promoted
                  ? `<span class="badge badge-promoted">${escapeHtml(evt.promotedLabel || "آگهی معرفی‌شده")}</span>`
                  : ""
              }
              ${evt.isFamilyFriendly ? `<span class="badge badge-info">خانوادگی (همراهی سرپرست)</span>` : ""}
            </div>
            <div style="font-size:0.82rem; font-weight:700;">
              📅 ${escapeHtml(toFaDigits(evt.jalaliDate))} • ساعت ${escapeHtml(toFaDigits(evt.startTime))} (${toFaDigits(
          evt.durationMinutes
        )} دقیقه)
            </div>
          </div>

          <div class="card-body">
            <h3 class="card-title">${escapeHtml(evt.title)}</h3>
            <p class="card-summary">${escapeHtml(evt.summary)}</p>
            <ul class="meta-list">
              <li><span aria-hidden="true">📍</span> <span>${escapeHtml(evt.city)} — ${escapeHtml(evt.area)} (${escapeHtml(
          evt.venueName
        )})</span></li>
              <li><span aria-hidden="true">🗣️</span> <span>زبان: ${escapeHtml(evt.language)}</span></li>
              <li><span aria-hidden="true">👥</span> <span>ظرفیت باقی‌مانده: ${toFaDigits(remaining)} از ${toFaDigits(
          evt.capacity
        )} نفر</span></li>
              <li><span aria-hidden="true">🧭</span> <span>میزبان: ${escapeHtml(evt.hostName)}</span></li>
            </ul>
          </div>

          <div class="card-footer">
            <span class="price-tag">${escapeHtml(priceLabel)}</span>
            <div style="display:flex; gap:6px;">
              ${isRegistered ? `<span class="badge badge-published">درخواست ثبت‌شده</span>` : ""}
              <button type="button" class="btn btn-primary btn-sm" data-open-event="${escapeHtml(evt.id)}">
                جزئیات و حضور
              </button>
            </div>
          </div>
        </article>
      `;
      })
      .join("");
  }

  /* -------------------- مودال جزئیات رویداد -------------------- */
  function openEventModal(eventId) {
    const evt = state.events.find((e) => e.id === eventId);
    if (!evt) return;
    const cat = getCategory(evt.categoryId);
    const effStatus = getEffectiveStatus(evt);
    const remaining = Math.max(0, evt.capacity - evt.registeredCount);
    const existingReg = state.registrations.find(
      (r) => r.eventId === evt.id && r.userId === state.user.id && r.status !== "cancelled"
    );

    const priceLabel =
      evt.priceType === "free"
        ? "رایگان"
        : evt.priceType === "venue_order"
        ? "رایگان + هزینه سفارش در مکان"
        : formatToman(evt.priceToman);

    const html = `
      ${
        cat.disclaimer
          ? `<div class="notice notice-info"><strong>یادآوری مهم:</strong> ${escapeHtml(cat.disclaimer)}</div>`
          : ""
      }
      ${
        evt.isFamilyFriendly
          ? `<div class="notice notice-warning"><strong>قانون ایمنی افراد زیر ۱۸ سال:</strong> حضور افراد زیر ۱۸ سال در این رویداد صرفاً با ثبت‌نام و همراهی مستقیم والدین یا سرپرست قانونی مجاز است.</div>`
          : ""
      }
      <p style="margin-top:0;">${escapeHtml(evt.description)}</p>

      <div class="detail-grid">
        <div class="detail-box">
          <strong>زمان و مدت برگزاری</strong>
          ${escapeHtml(toFaDigits(evt.jalaliDate))}، ساعت ${escapeHtml(toFaDigits(evt.startTime))} (${toFaDigits(
      evt.durationMinutes
    )} دقیقه) — وقت محلی ایران
        </div>
        <div class="detail-box">
          <strong>مکان و محدوده تقریبی</strong>
          ${escapeHtml(evt.city)} — ${escapeHtml(evt.area)}<br />
          <span style="color:var(--text-muted);">${escapeHtml(evt.venueName)}</span>
        </div>
        <div class="detail-box">
          <strong>برای چه کسی مناسب است؟</strong>
          ${escapeHtml(evt.agePolicy)}<br />
          <span style="color:var(--text-muted);">${escapeHtml(evt.ageReason || "")}</span>
        </div>
        <div class="detail-box">
          <strong>هزینه و جزئیات آن</strong>
          <span class="price-tag">${escapeHtml(priceLabel)}</span><br />
          <span>${escapeHtml(evt.priceDetails)}</span>
        </div>
        <div class="detail-box">
          <strong>برگزارکننده و ظرفیت</strong>
          ${escapeHtml(evt.hostName)} (${escapeHtml(evt.hostBadge || "میزبان")})<br />
          ظرفیت باقی‌مانده: ${toFaDigits(remaining)} از ${toFaDigits(evt.capacity)} نفر
        </div>
        <div class="detail-box">
          <strong>مهلت ثبت‌نام و شرایط لغو</strong>
          مهلت: ${escapeHtml(evt.registrationDeadline)}<br />
          لغو: ${escapeHtml(evt.cancellationPolicy)}
        </div>
      </div>

      <div class="detail-box" style="margin-bottom:12px;">
        <strong>برنامه تقریبی</strong>
        ${escapeHtml(evt.schedule || "در آغاز نشست توسط میزبان اعلام می‌شود.")}
      </div>

      <div class="detail-box" style="margin-bottom:16px;">
        <strong>قوانین رفتار و حضور</strong>
        ${escapeHtml(evt.rules)}
      </div>

      ${
        evt.priceType === "paid"
          ? `<div class="notice notice-warning"><strong>توجه مالی در نمونه اولیه:</strong> هیچ درگاه پرداختی متصل نیست. دکمه زیر صرفاً درخواست حضور نمایشی ثبت می‌کند و مبلغی دریافت نمی‌شود.</div>`
          : ""
      }

      <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:space-between; align-items:center; padding-top:12px; border-top:1px solid var(--border-subtle);">
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          ${
            existingReg
              ? `<button type="button" class="btn btn-danger" id="btn-cancel-rsvp" data-event-id="${escapeHtml(
                  evt.id
                )}">لغو درخواست حضور (نمایشی)</button>`
              : `<button type="button" class="btn btn-primary" id="btn-do-rsvp" data-event-id="${escapeHtml(
                  evt.id
                )}" ${effStatus === "full" || effStatus === "cancelled" ? "disabled" : ""}>
                  ${
                    effStatus === "full"
                      ? "ظرفیت تکمیل است"
                      : effStatus === "cancelled"
                      ? "رویداد لغو شده"
                      : "ثبت درخواست حضور (نمایشی)"
                  }
                </button>`
          }
          <button type="button" class="btn btn-secondary" id="btn-ask-host" data-event-id="${escapeHtml(evt.id)}">
            ارسال پرسش به میزبان
          </button>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-report-event" data-target-type="event" data-target-id="${escapeHtml(
          evt.id
        )}" data-target-title="${escapeHtml(evt.title)}">
          🚩 گزارش تخلف
        </button>
      </div>
    `;

    openModal(evt.title, html);

    const rsvpBtn = document.getElementById("btn-do-rsvp");
    if (rsvpBtn) {
      rsvpBtn.addEventListener("click", () => {
        if (evt.registeredCount >= evt.capacity) return;
        evt.registeredCount += 1;
        state.registrations.push({
          id: "reg-" + Date.now(),
          eventId: evt.id,
          userId: state.user.id,
          displayName: state.user.displayName,
          status: "requested",
          createdAt: "امروز (آزمایشی)"
        });
        saveState();
        showToast("درخواست حضور نمایشی شما ثبت شد و به «پنل من» اضافه گردید.");
        openEventModal(evt.id);
        renderEvents();
      });
    }

    const cancelBtn = document.getElementById("btn-cancel-rsvp");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        const reg = state.registrations.find(
          (r) => r.eventId === evt.id && r.userId === state.user.id && r.status !== "cancelled"
        );
        if (reg) {
          reg.status = "cancelled";
          evt.registeredCount = Math.max(0, evt.registeredCount - 1);
          saveState();
          showToast("درخواست حضور نمایشی شما لغو شد.");
          openEventModal(evt.id);
          renderEvents();
        }
      });
    }

    const askBtn = document.getElementById("btn-ask-host");
    if (askBtn) {
      askBtn.addEventListener("click", () => openQuestionModal(evt));
    }

    const repBtn = document.getElementById("btn-report-event");
    if (repBtn) {
      repBtn.addEventListener("click", () =>
        openReportModal("event", evt.id, evt.title)
      );
    }
  }

  /* -------------------- مودال پرسش محدود به میزبان (جایگزین کم‌ریسک چت آزاد در MVP) -------------------- */
  function openQuestionModal(evt) {
    const html = `
      <div class="notice notice-info">
        برای حفظ حریم خصوصی در نسخه اول، به‌جای چت آزاد یا انتشار شماره تلفن، می‌توانید پرسش کوتاه و مرتبط با رویداد را از طریق فرم کنترل‌شده ارسال کنید.
      </div>
      <form id="form-ask-host">
        <div class="field" style="margin-bottom:12px;">
          <label for="ask-text">پرسش شما از ${escapeHtml(evt.hostName)}</label>
          <textarea id="ask-text" required maxlength="300" placeholder="مثلاً: آیا امکان حضور همراه با ویلچر وجود دارد؟"></textarea>
          <span class="hint">لطفاً شماره تلفن یا اطلاعات شخصی حساس در متن وارد نکنید.</span>
        </div>
        <button type="submit" class="btn btn-primary">ارسال پرسش (نمایشی)</button>
      </form>
    `;
    openModal(`پرسش درباره: ${evt.title}`, html);
    document.getElementById("form-ask-host").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("ask-text").value.trim();
      if (!val) return;
      addAudit(`ارسال پرسش نمایشی برای رویداد «${evt.title}»`);
      saveState();
      closeModal();
      showToast("پرسش شما به صورت نمایشی ثبت شد (در نسخه اصلی از طریق سامانه به میزبان اطلاع‌رسانی می‌شود).");
    });
  }

  /* -------------------- گروه‌های هم‌مسیر (نسخهٔ نمایشی، بدون اطلاعات تماس) -------------------- */
  function renderGroups() {
    const grid = document.getElementById("groups-grid");
    if (!grid) return;

    const search = (document.getElementById("group-search")?.value || "").trim().toLowerCase();
    const city = document.getElementById("group-filter-city")?.value || "";
    const categoryId = document.getElementById("group-filter-topic")?.value || "";
    const allGroups = Array.isArray(state.groups) ? state.groups : [];
    const visibleGroups = allGroups.filter((group) => {
      const isPublic = !group.status || group.status === "published";
      if (!isPublic) return false;
      if (city && group.city !== city) return false;
      if (categoryId && group.categoryId !== categoryId) return false;
      const haystack = `${group.name} ${group.topic} ${group.description} ${group.city} ${group.area}`.toLowerCase();
      return !search || haystack.includes(search);
    });

    const count = document.getElementById("groups-count");
    if (count) count.textContent = `${toFaDigits(visibleGroups.length)} گروه یافت شد`;

    const requests = Array.isArray(state.groupRequests) ? state.groupRequests : [];
    const myRequests = requests.filter((request) => request.userId === state.user.id);
    const myPendingGroups = allGroups.filter((group) => group.ownerId === state.user.id && group.status === "pending");
    const statusBox = document.getElementById("groups-personal-status");
    if (statusBox) {
      const requestLines = myRequests.map((request) => {
        const group = allGroups.find((item) => item.id === request.groupId);
        const statusLabels = { pending: "در انتظار بررسی", accepted: "پذیرفته‌شده", rejected: "ردشده" };
        return `<li><span>${escapeHtml(group?.name || "گروه")}</span><span class="badge badge-info">${escapeHtml(statusLabels[request.status] || "ثبت‌شده")}</span></li>`;
      }).join("");
      const pendingLines = myPendingGroups.map((group) =>
        `<li><span>${escapeHtml(group.name)}</span><span class="badge badge-pending">در انتظار بررسی مدیر</span></li>`
      ).join("");
      statusBox.innerHTML = `
        <h3 style="margin:0 0 8px;">وضعیت گروه‌های من (نمایشی)</h3>
        <p class="section-subtitle" style="margin:0 0 8px;">درخواست عضویت: ${toFaDigits(myRequests.length)} · گروه‌های پیشنهادی در صف بررسی: ${toFaDigits(myPendingGroups.length)}</p>
        ${requestLines || pendingLines ? `<ul class="group-status-list">${requestLines}${pendingLines}</ul>` : `<p class="section-subtitle" style="margin:0;">هنوز درخواستی ثبت نکرده‌اید یا گروهی برای بررسی نفرستاده‌اید.</p>`}
        <p class="hint" style="margin:10px 0 0;">این داده‌ها فقط در مرورگر همین نمونه ذخیره می‌شوند؛ برای نمایش، شماره تماس یا نشانی دقیق وارد نکنید.</p>
      `;
    }

    if (visibleGroups.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <p><strong>گروهی با این فیلترها پیدا نشد.</strong></p>
          <p>فیلترها را تغییر دهید یا پیشنهاد ساخت یک گروه تازه را ثبت کنید.</p>
          <button type="button" class="btn btn-primary" id="btn-empty-create-group">پیشنهاد ساخت گروه</button>
        </div>
      `;
      const emptyCreate = document.getElementById("btn-empty-create-group");
      if (emptyCreate) emptyCreate.addEventListener("click", openCreateGroupModal);
      return;
    }

    grid.innerHTML = visibleGroups.map((group) => {
      const category = DATA.CATEGORIES.find((item) => item.id === group.categoryId) || DATA.CATEGORIES[0];
      const memberCount = Number(group.memberCount || 0);
      const maxMembers = Number(group.maxMembers || 0);
      const isFull = maxMembers > 0 && memberCount >= maxMembers;
      const existingRequest = requests.find((request) =>
        request.groupId === group.id && request.userId === state.user.id && ["pending", "accepted"].includes(request.status)
      );
      const joinLabel = existingRequest ? "درخواست ثبت شده" : isFull ? "ظرفیت تکمیل" : "درخواست عضویت";
      const joinDisabled = Boolean(existingRequest || isFull);
      return `
        <article class="card group-card">
          <div class="card-cover cover-tone-${escapeHtml(category.tone)}">
            <div class="card-badges">
              <span class="badge badge-cat"><span aria-hidden="true">${escapeHtml(category.icon)}</span> ${escapeHtml(group.topic || category.label)}</span>
              <span class="badge badge-info">${escapeHtml(group.agePolicy || "۱۸ سال به بالا")}</span>
            </div>
            <div class="group-place">📍 ${escapeHtml(group.city)} · ${escapeHtml(group.area || "محدودهٔ تقریبی")}</div>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(group.name)}</h3>
            <p class="card-summary">${escapeHtml(group.description || "توضیحی برای این گروه ثبت نشده است.")}</p>
            <ul class="meta-list">
              <li><span aria-hidden="true">🗓</span><span>${escapeHtml(group.schedule || "زمان‌بندی پس از هماهنگی اعلام می‌شود")}</span></li>
              <li><span aria-hidden="true">👥</span><span>${toFaDigits(memberCount)} از ${toFaDigits(maxMembers || "—")} نفر</span></li>
              <li><span aria-hidden="true">🔒</span><span>بدون نمایش عمومی راه تماس</span></li>
            </ul>
          </div>
          <div class="card-footer">
            <button type="button" class="btn ${joinDisabled ? "btn-secondary" : "btn-primary"} btn-sm" data-group-join="${escapeHtml(group.id)}" ${joinDisabled ? "disabled" : ""}>${joinLabel}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-group-report="${escapeHtml(group.id)}">🚩 گزارش گروه</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function openJoinGroupModal(groupId) {
    const group = (state.groups || []).find((item) => item.id === groupId);
    if (!group || group.status === "suspended" || group.status === "pending") return;
    const existing = (state.groupRequests || []).find((request) =>
      request.groupId === group.id && request.userId === state.user.id && ["pending", "accepted"].includes(request.status)
    );
    if (existing) {
      showToast("درخواست نمایشی شما برای این گروه قبلاً ثبت شده است.");
      return;
    }

    const html = `
      <div class="notice notice-warning">
        درخواست فقط در این نمونه ثبت می‌شود؛ این فرم نه احراز سن است و نه راه ارتباطی واقعی ایجاد می‌کند. گروه‌های زیر ۱۸ سال باید در قالب رویداد خانوادگیِ همراه سرپرست و پس از بررسی حقوقی طراحی شوند.
      </div>
      <p>درخواست عضویت در <strong>${escapeHtml(group.name)}</strong> · ${escapeHtml(group.city)}</p>
      <form id="form-group-join">
        <label class="checkbox-row" style="margin-bottom:14px;">
          <input type="checkbox" id="group-age-confirm" required />
          <span>تأیید می‌کنم در این نسخهٔ نمایشی ۱۸ سال یا بیشتر دارم.</span>
        </label>
        <button type="submit" class="btn btn-primary">ثبت درخواست (نمایشی)</button>
      </form>
    `;
    openModal("درخواست عضویت در گروه", html);
    document.getElementById("form-group-join").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!document.getElementById("group-age-confirm").checked) return;
      state.groupRequests = Array.isArray(state.groupRequests) ? state.groupRequests : [];
      state.groupRequests.unshift({
        id: `group-request-${Date.now()}`,
        groupId: group.id,
        userId: state.user.id,
        status: "pending",
        createdAt: "اکنون (آزمایشی)"
      });
      addAudit(`ثبت درخواست عضویت نمایشی برای گروه «${group.name}»`);
      saveState();
      closeModal();
      renderGroups();
      showToast("درخواست عضویت نمایشی ثبت شد؛ اطلاعات تماس دریافت نشد.");
    });
  }

  function openCreateGroupModal() {
    const topicOptions = DATA.CATEGORIES
      .filter((category) => !["family", "quiet"].includes(category.id))
      .map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.icon)} ${escapeHtml(category.label)}</option>`)
      .join("");
    const cityOptions = DATA.CITIES.map((city) =>
      `<option value="${escapeHtml(city)}" ${city === state.user.city ? "selected" : ""}>${escapeHtml(city)}</option>`
    ).join("");
    const html = `
      <div class="notice notice-info">
        پیشنهاد گروه ابتدا در صف بررسی نمایشی قرار می‌گیرد. نشانی دقیق، شماره تماس، ایمیل یا اطلاعات حساس را در عنوان و توضیح نگذارید.
      </div>
      <form id="form-create-group">
        <div class="form-grid-2">
          <div class="field" style="grid-column:1/-1;">
            <label for="new-group-name">نام گروه *</label>
            <input type="text" id="new-group-name" maxlength="70" required placeholder="مثلاً: گفت‌وگوی کتاب در جمع کوچک" />
          </div>
          <div class="field">
            <label for="new-group-topic">موضوع *</label>
            <select id="new-group-topic" required>${topicOptions}</select>
          </div>
          <div class="field">
            <label for="new-group-city">شهر *</label>
            <select id="new-group-city" required>${cityOptions}</select>
          </div>
          <div class="field" style="grid-column:1/-1;">
            <label for="new-group-area">محدودهٔ تقریبی *</label>
            <input type="text" id="new-group-area" maxlength="70" required placeholder="نام محله یا محدوده؛ نه نشانی دقیق" />
          </div>
          <div class="field" style="grid-column:1/-1;">
            <label for="new-group-description">توضیح کوتاه *</label>
            <textarea id="new-group-description" maxlength="400" required placeholder="هدف گروه، شیوهٔ گردهمایی و انتظارات را توضیح دهید؛ اطلاعات تماس ننویسید."></textarea>
          </div>
          <div class="field">
            <label for="new-group-schedule">برنامهٔ کلی (اختیاری)</label>
            <input type="text" id="new-group-schedule" maxlength="100" placeholder="مثلاً: هفته‌ای یک‌بار؛ زمان پس از هماهنگی" />
          </div>
          <div class="field">
            <label for="new-group-capacity">حداکثر اعضا</label>
            <input type="number" id="new-group-capacity" min="2" max="16" value="8" required />
          </div>
        </div>
        <label class="checkbox-row" style="margin:14px 0;">
          <input type="checkbox" id="new-group-adult-confirm" required />
          <span>تأیید می‌کنم این پیشنهاد برای افراد ۱۸ سال به بالا است؛ برای افراد زیر ۱۸ سال، مسیر خانوادگی با سرپرست و بررسی محلی لازم است.</span>
        </label>
        <button type="submit" class="btn btn-primary">ارسال پیشنهاد گروه</button>
      </form>
    `;
    openModal("پیشنهاد ساخت گروه", html);
    document.getElementById("form-create-group").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!document.getElementById("new-group-adult-confirm").checked) return;
      const categoryId = document.getElementById("new-group-topic").value;
      const category = DATA.CATEGORIES.find((item) => item.id === categoryId) || DATA.CATEGORIES[0];
      const newGroup = {
        id: `group-${Date.now()}`,
        name: document.getElementById("new-group-name").value.trim(),
        categoryId,
        topic: category.label,
        city: document.getElementById("new-group-city").value,
        area: document.getElementById("new-group-area").value.trim(),
        description: document.getElementById("new-group-description").value.trim(),
        schedule: document.getElementById("new-group-schedule").value.trim() || "پس از بررسی هماهنگ می‌شود",
        maxMembers: Number(document.getElementById("new-group-capacity").value) || 8,
        memberCount: 1,
        agePolicy: "۱۸ سال به بالا",
        status: "pending",
        ownerId: state.user.id,
        isSample: false
      };
      state.groups = Array.isArray(state.groups) ? state.groups : [];
      state.groups.unshift(newGroup);
      addAudit(`ارسال پیشنهاد گروه «${newGroup.name}» برای بررسی`);
      saveState();
      closeModal();
      renderGroups();
      showToast("پیشنهاد گروه در صف بررسی نمایشی قرار گرفت.");
    });
  }

  /* -------------------- صفحه مکان‌ها و افزودن مکان -------------------- */
  function renderVenues() {
    const city = document.getElementById("venue-filter-city").value;
    const amenity = document.getElementById("venue-filter-amenity").value;

    const list = state.venues.filter((v) => {
      if (city && v.city !== city) return false;
      if (amenity && !v.amenities.includes(amenity)) return false;
      return true;
    });

    const grid = document.getElementById("venues-grid");
    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>مکانی با این مشخصات یافت نشد.</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (v) => `
      <article class="card">
        <div class="card-cover cover-tone-sand">
          <div class="card-badges">
            <span class="badge badge-cat">☕ ${escapeHtml(v.type)}</span>
            <span class="badge badge-info">ظرفیت تا ${toFaDigits(v.capacity)} نفر</span>
          </div>
          <div style="font-size:0.82rem; font-weight:700;">📍 ${escapeHtml(v.city)} — ${escapeHtml(v.area)}</div>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(v.name)}</h3>
          <p class="card-summary">${escapeHtml(v.description)}</p>
          <ul class="meta-list">
            <li><span aria-hidden="true">🕒</span> <span>${escapeHtml(v.availableHours)}</span></li>
            <li><span aria-hidden="true">✨</span> <span>امکانات: ${escapeHtml(v.amenities.join("، "))}</span></li>
            <li><span aria-hidden="true">💰</span> <span>${escapeHtml(v.pricingModel)}</span></li>
          </ul>
        </div>
        <div class="card-footer">
          <span style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(v.verificationBadge)}</span>
          <button type="button" class="btn btn-primary btn-sm" data-open-venue="${escapeHtml(v.id)}">مشاهده شرایط</button>
        </div>
      </article>
    `
      )
      .join("");
  }

  function openVenueModal(venueId) {
    const v = state.venues.find((x) => x.id === venueId);
    if (!v) return;
    const html = `
      <div class="notice notice-warning">
        ثبت پروفایل مکان به معنای تأیید کیفیت، تضمین قانونی یا رزرو خودکار نیست. وضعیت راستی‌آزمایی: <strong>${escapeHtml(
          v.verificationBadge
        )}</strong>
      </div>
      <p style="margin-top:0;">${escapeHtml(v.description)}</p>
      <div class="detail-grid">
        <div class="detail-box"><strong>شهر و محدوده</strong>${escapeHtml(v.city)} — ${escapeHtml(v.area)}</div>
        <div class="detail-box"><strong>ظرفیت پیشنهادی</strong>حداکثر ${toFaDigits(v.capacity)} نفر</div>
        <div class="detail-box"><strong>ساعت‌های در دسترس</strong>${escapeHtml(v.availableHours)}</div>
        <div class="detail-box"><strong>مدل همکاری و هزینه</strong>${escapeHtml(v.pricingModel)}</div>
      </div>
      <div class="detail-box" style="margin-bottom:12px;">
        <strong>امکانات</strong>
        ${escapeHtml(v.amenities.join(" • "))}
      </div>
      <div class="detail-box" style="margin-bottom:16px;">
        <strong>محدودیت‌ها و قوانین مکان</strong>
        ${escapeHtml(v.restrictions)}
      </div>
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px;">
        <button type="button" class="btn btn-primary" id="btn-use-venue-create">ساخت رویداد در این مکان</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-report-venue">🚩 گزارش مشکل پروفایل</button>
      </div>
    `;
    openModal(v.name, html);
    document.getElementById("btn-use-venue-create").addEventListener("click", () => {
      closeModal();
      switchView("create");
      document.getElementById("evt-city").value = v.city;
      document.getElementById("evt-venue-mode").value = "existing";
      updateVenueModeUI();
      document.getElementById("evt-venue-id").value = v.id;
      document.getElementById("evt-area").value = v.area;
      showToast(`مکان «${v.name}» در فرم ساخت رویداد انتخاب شد.`);
    });
    document.getElementById("btn-report-venue").addEventListener("click", () => {
      openReportModal("venue", v.id, v.name);
    });
  }

  function openAddVenueModal() {
    const html = `
      <div class="notice notice-info">
        فیلدهای ستاره‌دار برای انتشار اولیه ضروری هستند؛ بقیه موارد اختیاری‌اند اما به تصمیم‌گیری برگزارکنندگان کمک می‌کنند.
      </div>
      <form id="form-add-venue">
        <div class="form-grid-2">
          <div class="field"><label for="v-name">نام مکان *</label><input type="text" id="v-name" required placeholder="مثلاً: کافه‌کتاب آفتاب" /></div>
          <div class="field"><label for="v-type">نوع مکان *</label><input type="text" id="v-type" required placeholder="کافه، کتاب‌فروشی، سالن کوچک..." /></div>
          <div class="field"><label for="v-city">شهر *</label>
            <select id="v-city">${DATA.CITIES.map((c) => `<option value="${c}">${c}</option>`).join("")}</select>
          </div>
          <div class="field"><label for="v-area">محدوده تقریبی *</label><input type="text" id="v-area" required placeholder="مثلاً: محدوده کریمخان" /></div>
          <div class="field"><label for="v-capacity">ظرفیت پیشنهادی (نفر) *</label><input type="number" id="v-capacity" min="4" max="200" value="16" required /></div>
          <div class="field"><label for="v-hours">ساعت‌های در دسترس *</label><input type="text" id="v-hours" required placeholder="شنبه‌تاچهارشنبه ۱۶ تا ۲۱" /></div>
          <div class="field" style="grid-column:1/-1;"><label for="v-desc">توضیح فضا *</label><textarea id="v-desc" required placeholder="ویژگی‌های فضا و نوع رویدادهای مناسب..."></textarea></div>
          <div class="field" style="grid-column:1/-1;"><label for="v-amenities">امکانات (با ویرگول جدا کنید — اختیاری)</label><input type="text" id="v-amenities" value="اینترنت وای‌فای، فضای آرام، پذیرایی" /></div>
          <div class="field" style="grid-column:1/-1;"><label for="v-restrictions">محدودیت‌ها و شرایط لغو *</label><input type="text" id="v-restrictions" required placeholder="مثلاً: حداقل سفارش، محدودیت صدا، لغو ۲۴ ساعته" /></div>
          <div class="field" style="grid-column:1/-1;"><label for="v-pricing">مدل همکاری یا محدوده هزینه *</label><input type="text" id="v-pricing" required placeholder="مثلاً: بدون اجاره ثابت، مبتنی بر سفارش منو" /></div>
        </div>
        <div style="margin-top:16px; display:flex; justify-content:flex-end; gap:8px;">
          <button type="submit" class="btn btn-primary">ثبت پروفایل مکان (نمایشی)</button>
        </div>
      </form>
    `;
    openModal("معرفی مکان جدید", html);
    document.getElementById("form-add-venue").addEventListener("submit", (e) => {
      e.preventDefault();
      const newVenue = {
        id: "venue-" + Date.now(),
        name: document.getElementById("v-name").value.trim(),
        type: document.getElementById("v-type").value.trim(),
        city: document.getElementById("v-city").value,
        area: document.getElementById("v-area").value.trim(),
        capacity: Number(document.getElementById("v-capacity").value) || 15,
        availableHours: document.getElementById("v-hours").value.trim(),
        description: document.getElementById("v-desc").value.trim(),
        amenities: document
          .getElementById("v-amenities")
          .value.split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean),
        restrictions: document.getElementById("v-restrictions").value.trim(),
        pricingModel: document.getElementById("v-pricing").value.trim(),
        verificationBadge: "ثبت‌شده در نمونه محلی (راستی‌آزمایی نشده)",
        ownerName: state.user.displayName,
        ownerId: state.user.id,
        isSample: false
      };
      state.venues.unshift(newVenue);
      saveState();
      populateWizardSelects();
      closeModal();
      renderVenues();
      showToast(`مکان «${newVenue.name}» با موفقیت اضافه شد.`);
    });
  }

  /* -------------------- ویزارد مرحله‌ای ساخت رویداد -------------------- */
  function updateWizardUI() {
    document.querySelectorAll(".wizard-step").forEach((el) => {
      el.hidden = Number(el.dataset.step) !== wizardStep;
    });
    document.querySelectorAll("#wizard-stepper .step-item").forEach((el) => {
      const s = Number(el.dataset.step);
      el.classList.toggle("active", s === wizardStep);
      el.classList.toggle("done", s < wizardStep);
    });
    document.getElementById("btn-wizard-prev").hidden = wizardStep === 1;
    document.getElementById("btn-wizard-next").hidden = wizardStep === 4;
    document.getElementById("btn-wizard-submit").hidden = wizardStep !== 4;
    document.getElementById("btn-wizard-draft").hidden = wizardStep !== 4;
  }

  function updateVenueModeUI() {
    const mode = document.getElementById("evt-venue-mode").value;
    document.getElementById("wrap-existing-venue").hidden = mode !== "existing";
    document.getElementById("wrap-venue-needs").hidden = mode !== "need_venue";
  }

  function updatePriceModeUI() {
    const type = document.getElementById("evt-price-type").value;
    document.getElementById("wrap-price-amount").hidden = type !== "paid";
  }

  function setFieldError(inputId, msg) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(`err-${inputId}`);
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (err) err.textContent = msg || "";
  }

  function validateWizardStep(step) {
    let ok = true;
    if (step === 1) {
      const title = document.getElementById("evt-title").value.trim();
      const summary = document.getElementById("evt-summary").value.trim();
      const desc = document.getElementById("evt-description").value.trim();
      setFieldError("evt-title", title.length < 5 ? "عنوان باید حداقل ۵ کاراکتر و گویا باشد." : "");
      setFieldError("evt-summary", summary.length < 10 ? "خلاصه کوتاه حداقل ۱۰ کاراکتر باشد." : "");
      setFieldError("evt-description", desc.length < 20 ? "توضیح کامل حداقل ۲۰ کاراکتر باشد." : "");
      if (title.length < 5 || summary.length < 10 || desc.length < 20) ok = false;
    }
    if (step === 2) {
      const date = document.getElementById("evt-jalali-date").value.trim();
      const time = document.getElementById("evt-start-time").value.trim();
      const area = document.getElementById("evt-area").value.trim();
      setFieldError("evt-jalali-date", !date ? "تاریخ شمسی رویداد را وارد کنید." : "");
      setFieldError("evt-start-time", !time ? "ساعت شروع را وارد کنید." : "");
      setFieldError("evt-area", area.length < 3 ? "محدوده تقریبی را مشخص کنید." : "");
      if (!date || !time || area.length < 3) ok = false;
    }
    if (step === 3) {
      const cap = Number(document.getElementById("evt-capacity").value);
      const priceDetails = document.getElementById("evt-price-details").value.trim();
      setFieldError("evt-capacity", !cap || cap < 2 || cap > 100 ? "ظرفیت باید بین ۲ تا ۱۰۰ نفر باشد." : "");
      setFieldError("evt-price-details", priceDetails.length < 5 ? "لطفاً شفاف توضیح دهید هزینه شامل چه مواردی است." : "");
      if (!cap || cap < 2 || cap > 100 || priceDetails.length < 5) ok = false;
    }
    if (step === 4) {
      const rules = document.getElementById("evt-rules").value.trim();
      setFieldError("evt-rules", rules.length < 10 ? "نوشتن قوانین رفتار برای ایمنی شرکت‌کنندگان ضروری است." : "");
      if (rules.length < 10) ok = false;
    }
    return ok;
  }

  function createEventFromWizard(asDraft) {
    if (!validateWizardStep(4)) return;
    const venueMode = document.getElementById("evt-venue-mode").value;
    const city = document.getElementById("evt-city").value;
    const selectedVenueId = document.getElementById("evt-venue-id").value;
    const venueObj = state.venues.find((v) => v.id === selectedVenueId);

    let venueId = null;
    let venueName = "مکان معرفی‌شده توسط میزبان";
    let status = asDraft ? "draft" : "published";

    if (venueMode === "existing" && venueObj) {
      venueId = venueObj.id;
      venueName = venueObj.name;
    } else if (venueMode === "need_venue") {
      venueName = "هنوز مکان پیدا نشده (در انتظار تأیید مکان)";
      if (!asDraft) status = "pending_venue";
    }

    const ageVal = document.getElementById("evt-age-policy").value;
    const isFamily = ageVal === "family";
    const agePolicyText =
      ageVal === "family"
        ? "۱۰ تا ۷۰ سال — حضور افراد زیر ۱۸ سال فقط با همراهی سرپرست"
        : ageVal === "custom_adult"
        ? "بازه سنی مشخص بزرگسال (۱۸+)"
        : "۱۸ سال به بالا";

    const priceType = document.getElementById("evt-price-type").value;
    const priceToman = priceType === "paid" ? Number(document.getElementById("evt-price-toman").value) || 0 : 0;

    const newEvent = {
      id: "evt-" + Date.now(),
      title: document.getElementById("evt-title").value.trim(),
      summary: document.getElementById("evt-summary").value.trim(),
      description: document.getElementById("evt-description").value.trim(),
      categoryId: document.getElementById("evt-category").value,
      language: document.getElementById("evt-language").value,
      startIso: new Date().toISOString(),
      jalaliDate: document.getElementById("evt-jalali-date").value.trim(),
      startTime: document.getElementById("evt-start-time").value.trim(),
      durationMinutes: Number(document.getElementById("evt-duration").value) || 90,
      timezone: "Asia/Tehran",
      city,
      area: document.getElementById("evt-area").value.trim(),
      venueId,
      venueName,
      status,
      capacity: Number(document.getElementById("evt-capacity").value) || 12,
      registeredCount: 0,
      agePolicy: agePolicyText,
      ageReason: document.getElementById("evt-age-reason").value.trim() || "شفافیت شرایط حضور برای شرکت‌کنندگان",
      isFamilyFriendly: isFamily,
      priceType,
      priceToman,
      priceDetails: document.getElementById("evt-price-details").value.trim(),
      schedule: document.getElementById("evt-schedule").value.trim(),
      rules: document.getElementById("evt-rules").value.trim(),
      cancellationPolicy: document.getElementById("evt-cancel-policy").value.trim(),
      registrationDeadline: document.getElementById("evt-deadline").value.trim(),
      hostName: state.user.displayName,
      hostId: state.user.id,
      hostBadge: "برگزارکننده آزمایشی",
      promoted: false,
      isSample: false
    };

    state.events.unshift(newEvent);

    if (venueMode === "need_venue" && !asDraft) {
      const targetVenue = state.venues.find((v) => v.city === city && v.ownerId === state.user.id) || state.venues[0];
      state.venueRequests.unshift({
        id: "vreq-" + Date.now(),
        eventId: newEvent.id,
        eventTitle: newEvent.title,
        organizerName: state.user.displayName,
        targetVenueId: targetVenue ? targetVenue.id : null,
        city,
        requestedDate: `${newEvent.jalaliDate} ساعت ${newEvent.startTime}`,
        expectedGuests: newEvent.capacity,
        needs: document.getElementById("evt-venue-needs").value.trim() || "نیاز به هماهنگی ظرفیت و امکانات",
        status: "pending",
        venueNote: ""
      });
    }

    addAudit(`ایجاد رویداد «${newEvent.title}» با وضعیت ${DATA.STATUS_LABELS[status]}`);
    saveState();

    document.getElementById("event-wizard-form").reset();
    wizardStep = 1;
    updateWizardUI();
    updateVenueModeUI();
    updatePriceModeUI();

    showToast(
      asDraft
        ? "پیش‌نویس رویداد در «پنل برگزارکننده» ذخیره شد."
        : status === "pending_venue"
        ? "رویداد با وضعیت «در انتظار تأیید مکان» ثبت و درخواست مکان ایجاد شد."
        : "رویداد با موفقیت منتشر شد!"
    );
    switchView(asDraft ? "dashboard" : "explore");
  }

  /* -------------------- پنل من (چندنقشی) -------------------- */
  function renderDashboard() {
    document.querySelectorAll("[data-dash-tab]").forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.dashTab === currentDashTab));
    });

    const container = document.getElementById("dashboard-content");

    if (currentDashTab === "participant") {
      const myRegs = state.registrations.filter((r) => r.userId === state.user.id && r.status !== "cancelled");
      container.innerHTML = `
        <div class="panel-box">
          <h3 style="margin-top:0;">رویدادهای ثبت‌نام‌شده من (${toFaDigits(myRegs.length)})</h3>
          ${
            myRegs.length === 0
              ? `<p style="color:var(--text-secondary);">هنوز در رویدادی درخواست حضور ثبت نکرده‌اید.</p>
                 <button type="button" class="btn btn-primary btn-sm" data-nav="explore">کاوش رویدادها</button>`
              : myRegs
                  .map((reg) => {
                    const evt = state.events.find((e) => e.id === reg.eventId);
                    if (!evt) return "";
                    return `
                    <div class="list-item-row">
                      <div>
                        <strong>${escapeHtml(evt.title)}</strong>
                        <div style="font-size:0.84rem; color:var(--text-secondary);">
                          📅 ${escapeHtml(toFaDigits(evt.jalaliDate))} ساعت ${escapeHtml(toFaDigits(evt.startTime))} • 📍 ${escapeHtml(
                      evt.city
                    )} — ${escapeHtml(evt.venueName)}
                        </div>
                      </div>
                      <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-secondary btn-sm" data-open-event="${escapeHtml(
                          evt.id
                        )}">مشاهده</button>
                      </div>
                    </div>
                  `;
                  })
                  .join("")
          }
        </div>
      `;
    } else if (currentDashTab === "organizer") {
      const myEvents = state.events.filter((e) => e.hostId === state.user.id);
      container.innerHTML = `
        <div class="panel-box">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <h3 style="margin:0;">رویدادهایی که من برگزار می‌کنم (${toFaDigits(myEvents.length)})</h3>
            <button type="button" class="btn btn-primary btn-sm" data-nav="create">+ ساخت رویداد جدید</button>
          </div>
          <div class="notice notice-info">
            <strong>حفظ حریم خصوصی شرکت‌کنندگان:</strong> برگزارکننده صرفاً نام نمایشی و وضعیت ثبت‌نام را می‌بیند؛ شماره تماس یا اطلاعات شخصی بیش از نیاز نمایش داده نمی‌شود.
          </div>
          ${
            myEvents.length === 0
              ? `<p style="color:var(--text-secondary);">هنوز رویدادی نساخته‌اید.</p>`
              : myEvents
                  .map((evt) => {
                    const regs = state.registrations.filter((r) => r.eventId === evt.id && r.status !== "cancelled");
                    return `
                    <div class="list-item-row">
                      <div>
                        <strong>${escapeHtml(evt.title)}</strong>
                        <span class="badge badge-info" style="margin-right:6px;">${escapeHtml(
                          DATA.STATUS_LABELS[getEffectiveStatus(evt)]
                        )}</span>
                        <div style="font-size:0.84rem; color:var(--text-secondary);">
                          ثبت‌نام نمایشی: ${toFaDigits(evt.registeredCount)} از ${toFaDigits(evt.capacity)} نفر
                          ${
                            regs.length > 0
                              ? ` • فهرست (حداقل داده): ${regs.map((r) => escapeHtml(r.displayName)).join("، ")}`
                              : ""
                          }
                        </div>
                      </div>
                      <div style="display:flex; flex-wrap:wrap; gap:6px;">
                        ${
                          evt.status === "draft"
                            ? `<button type="button" class="btn btn-primary btn-sm" data-org-publish="${escapeHtml(
                                evt.id
                              )}">انتشار</button>`
                            : ""
                        }
                        ${
                          evt.status !== "cancelled"
                            ? `<button type="button" class="btn btn-danger btn-sm" data-org-cancel="${escapeHtml(
                                evt.id
                              )}">لغو رویداد</button>`
                            : ""
                        }
                      </div>
                    </div>
                  `;
                  })
                  .join("")
          }
        </div>
      `;
    } else if (currentDashTab === "venue_owner") {
      const myVenues = state.venues.filter((v) => v.ownerId === state.user.id);
      container.innerHTML = `
        <div class="panel-box">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <h3 style="margin:0;">مکان‌های ثبت‌شده من (${toFaDigits(myVenues.length)})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="btn-dash-add-venue">+ معرفی مکان جدید</button>
          </div>
          ${
            myVenues.length === 0
              ? `<p style="color:var(--text-secondary);">مکانی با حساب شما ثبت نشده است.</p>`
              : myVenues
                  .map(
                    (v) => `
                  <div class="list-item-row">
                    <div>
                      <strong>${escapeHtml(v.name)}</strong> — ${escapeHtml(v.city)} (${escapeHtml(v.area)})
                      <div style="font-size:0.84rem; color:var(--text-secondary);">ظرفیت تا ${toFaDigits(
                        v.capacity
                      )} نفر • ${escapeHtml(v.availableHours)}</div>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-open-venue="${escapeHtml(
                      v.id
                    )}">مشاهده پروفایل</button>
                  </div>
                `
                  )
                  .join("")
          }
        </div>

        <div class="panel-box">
          <h3 style="margin-top:0;">درخواست‌های مکان از سوی برگزارکنندگان (${toFaDigits(state.venueRequests.length)})</h3>
          ${
            state.venueRequests.length === 0
              ? `<p style="color:var(--text-secondary);">درخواستی در صف نیست.</p>`
              : state.venueRequests
                  .map(
                    (req) => `
                  <div class="list-item-row">
                    <div>
                      <strong>${escapeHtml(req.eventTitle)}</strong>
                      <span class="badge ${
                        req.status === "accepted"
                          ? "badge-published"
                          : req.status === "rejected"
                          ? "badge-full"
                          : "badge-pending"
                      }">${
                      req.status === "accepted"
                        ? "پذیرفته‌شده"
                        : req.status === "rejected"
                        ? "ردشده"
                        : "در انتظار پاسخ"
                    }</span>
                      <div style="font-size:0.84rem; color:var(--text-secondary);">
                        برگزارکننده: ${escapeHtml(req.organizerName)} • تاریخ: ${escapeHtml(
                      toFaDigits(req.requestedDate)
                    )} • حدود ${toFaDigits(req.expectedGuests)} نفر<br />
                        نیازها: ${escapeHtml(req.needs)}
                      </div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      ${
                        req.status === "pending"
                          ? `
                        <button type="button" class="btn btn-primary btn-sm" data-vreq-action="accept" data-vreq-id="${escapeHtml(
                          req.id
                        )}">پذیرش میزبانی</button>
                        <button type="button" class="btn btn-danger btn-sm" data-vreq-action="reject" data-vreq-id="${escapeHtml(
                          req.id
                        )}">رد درخواست</button>
                      `
                          : ""
                      }
                    </div>
                  </div>
                `
                  )
                  .join("")
          }
        </div>
      `;

      const addBtn = document.getElementById("btn-dash-add-venue");
      if (addBtn) addBtn.addEventListener("click", openAddVenueModal);
    } else if (currentDashTab === "profile") {
      container.innerHTML = `
        <div class="panel-box">
          <h3 style="margin-top:0;">تنظیمات پروفایل و حریم خصوصی (حداقل داده)</h3>
          <div class="notice notice-info">
            ما به‌جای تاریخ تولد دقیق، صرفاً بازه سنی کلی دریافت می‌کنیم و اطلاعات خصوصی شما به صورت عمومی نمایش داده نمی‌شود.
          </div>
          <form id="form-profile">
            <div class="form-grid-2">
              <div class="field">
                <label for="prof-name">نام نمایشی (عمومی)</label>
                <input type="text" id="prof-name" value="${escapeHtml(state.user.displayName)}" required />
              </div>
              <div class="field">
                <label for="prof-city">شهر اصلی</label>
                <select id="prof-city">
                  ${DATA.CITIES.map(
                    (c) => `<option value="${c}" ${c === state.user.city ? "selected" : ""}>${c}</option>`
                  ).join("")}
                </select>
              </div>
              <div class="field">
                <label for="prof-age-band">بازه سنی (خصوصی — بدون تاریخ تولد دقیق)</label>
                <select id="prof-age-band">
                  ${["۱۸ تا ۲۴ سال", "۲۵ تا ۳۴ سال", "۳۵ تا ۴۹ سال", "۵۰ سال به بالا"]
                    .map((b) => `<option value="${b}" ${b === state.user.ageBand ? "selected" : ""}>${b}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="field">
                <label for="prof-a11y">یادداشت دسترس‌پذیری شخصی (خصوصی)</label>
                <input type="text" id="prof-a11y" value="${escapeHtml(state.user.accessibilityNote || "")}" />
              </div>
            </div>
            <div style="margin-top:16px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px;">
              <button type="submit" class="btn btn-primary">ذخیره تغییرات</button>
              <button type="button" class="btn btn-danger" id="btn-delete-my-data">درخواست حذف حساب و پاک‌سازی داده‌های محلی</button>
            </div>
          </form>
        </div>
      `;

      document.getElementById("form-profile").addEventListener("submit", (e) => {
        e.preventDefault();
        state.user.displayName = document.getElementById("prof-name").value.trim() || state.user.displayName;
        state.user.city = document.getElementById("prof-city").value;
        state.user.ageBand = document.getElementById("prof-age-band").value;
        state.user.accessibilityNote = document.getElementById("prof-a11y").value.trim();
        saveState();
        showToast("تنظیمات پروفایل ذخیره شد.");
      });

      document.getElementById("btn-delete-my-data").addEventListener("click", () => {
        clearAllSampleData();
      });
    }
  }

  /* -------------------- گزارش تخلف و پنل نظارت آزمایشی -------------------- */
  function openReportModal(targetType, targetId, targetTitle) {
    const html = `
      <form id="form-report">
        <p style="margin-top:0;">گزارش درباره: <strong>${escapeHtml(targetTitle)}</strong></p>
        <div class="field" style="margin-bottom:12px;">
          <label for="rep-reason">دلیل گزارش *</label>
          <select id="rep-reason" required>
            <option value="نگرانی ایمنی یا نقض قوانین سن">نگرانی ایمنی یا نقض قوانین سن (زیر ۱۸ سال)</option>
            <option value="ابهام در هزینه یا شرایط حضور">ابهام در هزینه یا شرایط حضور</option>
            <option value="رفتار نامناسب یا آزاردهنده">رفتار نامناسب، تبعیض یا آزار</option>
            <option value="اطلاعات گمراه‌کننده یا هرزنامه">اطلاعات گمراه‌کننده یا تبلیغات ناخواسته</option>
            <option value="انتشار اطلاعات شخصی بدون اجازه">انتشار شماره تماس یا اطلاعات شخصی افراد</option>
          </select>
        </div>
        <div class="field" style="margin-bottom:14px;">
          <label for="rep-details">توضیح کوتاه (اختیاری)</label>
          <textarea id="rep-details" placeholder="جزئیاتی که به بررسی دقیق‌تر کمک می‌کند..."></textarea>
        </div>
        <button type="submit" class="btn btn-danger">ثبت گزارش برای بررسی</button>
      </form>
    `;
    openModal("گزارش تخلف یا محتوای نامناسب", html);

    document.getElementById("form-report").addEventListener("submit", (e) => {
      e.preventDefault();
      state.reports.unshift({
        id: "rep-" + Date.now(),
        targetType,
        targetId,
        targetTitle,
        reason: document.getElementById("rep-reason").value,
        details: document.getElementById("rep-details").value.trim() || "—",
        reporterName: state.user.displayName,
        status: "pending",
        createdAt: "اکنون (آزمایشی)"
      });
      addAudit(`ثبت گزارش جدید درباره «${targetTitle}»`);
      saveState();
      closeModal();
      showToast("گزارش شما ثبت شد و در «پنل نظارت آزمایشی» قابل مشاهده است.");
    });
  }

  function renderModeration() {
    const container = document.getElementById("moderation-content");
    const statusMap = {
      pending: { label: "در انتظار بررسی", cls: "badge-pending" },
      reviewed: { label: "بررسی‌شده", cls: "badge-info" },
      suspended: { label: "محتوا تعلیق شد", cls: "badge-full" },
      dismissed: { label: "رد گزارش", cls: "badge-cat" }
    };
    const pendingGroups = (state.groups || []).filter((group) => group.status === "pending");

    container.innerHTML = `
      <div class="panel-box">
        <h3 style="margin-top:0;">صف گزارش‌های کاربران (${toFaDigits(state.reports.length)})</h3>
        ${
          state.reports.length === 0
            ? `<p style="color:var(--text-secondary);">هیچ گزارشی ثبت نشده است.</p>`
            : state.reports
                .map((r) => {
                  const st = statusMap[r.status] || statusMap.pending;
                  return `
                  <div class="list-item-row">
                    <div>
                      <strong>${escapeHtml(r.targetTitle)}</strong>
                      <span class="badge ${st.cls}" style="margin-right:6px;">${st.label}</span>
                      <div style="font-size:0.84rem; color:var(--text-secondary);">
                        دلیل: ${escapeHtml(r.reason)} • زمان: ${escapeHtml(r.createdAt)}<br />
                        توضیح: ${escapeHtml(r.details)}
                      </div>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:6px;">
                      <button type="button" class="btn btn-danger btn-sm" data-mod-action="suspend" data-rep-id="${escapeHtml(
                        r.id
                      )}">تعلیق محتوا</button>
                      <button type="button" class="btn btn-secondary btn-sm" data-mod-action="reviewed" data-rep-id="${escapeHtml(
                        r.id
                      )}">علامت بررسی‌شده</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-mod-action="dismissed" data-rep-id="${escapeHtml(
                        r.id
                      )}">رد گزارش</button>
                    </div>
                  </div>
                `;
                })
                .join("")
        }
      </div>

      <div class="panel-box">
        <h3 style="margin-top:0;">پیشنهادهای گروه در انتظار بررسی (${toFaDigits(pendingGroups.length)})</h3>
        ${pendingGroups.length === 0
          ? `<p style="color:var(--text-secondary);">پیشنهاد تازه‌ای برای بررسی نیست.</p>`
          : pendingGroups.map((group) => `
              <div class="list-item-row">
                <div>
                  <strong>${escapeHtml(group.name)}</strong>
                  <div style="font-size:0.84rem;color:var(--text-secondary);">
                    ${escapeHtml(group.topic)} · ${escapeHtml(group.city)} · ${escapeHtml(group.area)}<br />
                    ${escapeHtml(group.description)}
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  <button type="button" class="btn btn-primary btn-sm" data-group-review="publish" data-group-id="${escapeHtml(group.id)}">تأیید نمایشی</button>
                  <button type="button" class="btn btn-danger btn-sm" data-group-review="reject" data-group-id="${escapeHtml(group.id)}">رد پیشنهاد</button>
                </div>
              </div>
            `).join("")}
      </div>

      <div class="panel-box">
        <h3 style="margin-top:0;">ثبت وقایع حساس (Audit Log نمایشی)</h3>
        <ul class="meta-list">
          ${state.auditLog
            .slice(0, 10)
            .map((log) => `<li><span>📝</span> <span><strong>${escapeHtml(log.time)}:</strong> ${escapeHtml(log.action)}</span></li>`)
            .join("")}
        </ul>
      </div>
    `;
  }

  /* -------------------- مدیریت مودال -------------------- */
  function openModal(title, bodyHtml) {
    lastFocusedEl = document.activeElement;
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").innerHTML = bodyHtml;
    const backdrop = document.getElementById("modal-backdrop");
    backdrop.hidden = false;
    document.getElementById("btn-modal-close").focus();
  }

  function closeModal() {
    document.getElementById("modal-backdrop").hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  /* -------------------- بازنشانی و پاک‌سازی داده‌های نمونه -------------------- */
  function resetSampleData() {
    state = DATA.createInitialState();
    saveState();
    applyPreferences();
    initSelectOptions();
    switchView(currentView);
    showToast("داده‌های نمونه به حالت اولیه بازنشانی شدند.");
  }

  function clearAllSampleData() {
    const prefs = state.preferences;
    state = {
      user: {
        id: "user-demo-1",
        displayName: "کاربر مهمان",
        city: "تهران",
        preferredLanguage: "فارسی",
        ageBand: "۲۵ تا ۳۴ سال",
        roles: ["participant", "organizer", "venue_owner"],
        interests: [],
        accessibilityNote: ""
      },
      venues: [],
      events: [],
      venueRequests: [],
      registrations: [],
      reports: [],
      groups: [],
      groupRequests: [],
      auditLog: [{ time: "اکنون", action: "پاک‌سازی کامل داده‌های نمونه و محلی" }],
      preferences: prefs
    };
    saveState();
    populateWizardSelects();
    switchView(currentView);
    showToast("تمام داده‌های نمونه و محلی پاک شدند. برای بازگشت، «بازنشانی داده نمونه» را بزنید.");
  }

  /* -------------------- اتصال رویدادهای صفحه -------------------- */
  function bindEvents() {
    // ناوبری و اکشن‌های کلیکی (Event Delegation)
    document.addEventListener("click", (e) => {
      const navTarget = e.target.closest("[data-nav]");
      if (navTarget) {
        switchView(navTarget.dataset.nav);
        return;
      }

      const catChip = e.target.closest("[data-cat-id]");
      if (catChip) {
        selectedCategory = catChip.dataset.catId;
        renderCategoryStrip();
        renderEvents();
        return;
      }

      const openEvt = e.target.closest("[data-open-event]");
      if (openEvt) {
        openEventModal(openEvt.dataset.openEvent);
        return;
      }

      const openVen = e.target.closest("[data-open-venue]");
      if (openVen) {
        openVenueModal(openVen.dataset.openVenue);
        return;
      }

      const joinGroup = e.target.closest("[data-group-join]");
      if (joinGroup) {
        openJoinGroupModal(joinGroup.dataset.groupJoin);
        return;
      }

      const reportGroup = e.target.closest("[data-group-report]");
      if (reportGroup) {
        const group = (state.groups || []).find((item) => item.id === reportGroup.dataset.groupReport);
        if (group) openReportModal("group", group.id, group.name);
        return;
      }

      const reviewGroup = e.target.closest("[data-group-review]");
      if (reviewGroup) {
        const group = (state.groups || []).find((item) => item.id === reviewGroup.dataset.groupId);
        if (group) {
          group.status = reviewGroup.dataset.groupReview === "publish" ? "published" : "rejected";
          addAudit(`${group.status === "published" ? "تأیید" : "رد"} پیشنهاد گروه «${group.name}»`);
          saveState();
          renderModeration();
          if (currentView === "groups") renderGroups();
          showToast(group.status === "published" ? "گروه در نمونه منتشر شد." : "پیشنهاد گروه رد شد.");
        }
        return;
      }

      const dashTab = e.target.closest("[data-dash-tab]");
      if (dashTab) {
        currentDashTab = dashTab.dataset.dashTab;
        renderDashboard();
        return;
      }

      const orgPub = e.target.closest("[data-org-publish]");
      if (orgPub) {
        const evt = state.events.find((x) => x.id === orgPub.dataset.orgPublish);
        if (evt) {
          evt.status = "published";
          saveState();
          renderDashboard();
          showToast("رویداد منتشر شد.");
        }
        return;
      }

      const orgCancel = e.target.closest("[data-org-cancel]");
      if (orgCancel) {
        const evt = state.events.find((x) => x.id === orgCancel.dataset.orgCancel);
        if (evt) {
          evt.status = "cancelled";
          addAudit(`لغو رویداد «${evt.title}» توسط برگزارکننده`);
          saveState();
          renderDashboard();
          showToast("وضعیت رویداد به «لغوشده» تغییر کرد.");
        }
        return;
      }

      const vreqBtn = e.target.closest("[data-vreq-action]");
      if (vreqBtn) {
        const req = state.venueRequests.find((r) => r.id === vreqBtn.dataset.vreqId);
        if (req) {
          const act = vreqBtn.dataset.vreqAction;
          req.status = act === "accept" ? "accepted" : "rejected";
          if (act === "accept") {
            const evt = state.events.find((x) => x.id === req.eventId);
            const myVenue = state.venues.find((v) => v.ownerId === state.user.id) || state.venues[0];
            if (evt && myVenue) {
              evt.venueId = myVenue.id;
              evt.venueName = myVenue.name;
              evt.status = "published";
            }
          }
          addAudit(`${act === "accept" ? "پذیرش" : "رد"} درخواست مکان برای «${req.eventTitle}»`);
          saveState();
          renderDashboard();
          showToast(act === "accept" ? "درخواست میزبانی پذیرفته شد و رویداد منتشر گردید." : "درخواست میزبانی رد شد.");
        }
        return;
      }

      const modBtn = e.target.closest("[data-mod-action]");
      if (modBtn) {
        const rep = state.reports.find((r) => r.id === modBtn.dataset.repId);
        if (rep) {
          const act = modBtn.dataset.modAction;
          rep.status = act === "suspend" ? "suspended" : act;
          if (act === "suspend" && rep.targetType === "event") {
            const evt = state.events.find((x) => x.id === rep.targetId);
            if (evt) evt.status = "cancelled";
          }
          if (act === "suspend" && rep.targetType === "group") {
            const group = (state.groups || []).find((x) => x.id === rep.targetId);
            if (group) group.status = "suspended";
          }
          addAudit(`تصمیم نظارتی (${rep.status}) برای گزارش «${rep.targetTitle}»`);
          saveState();
          renderModeration();
          if (currentView === "groups") renderGroups();
          showToast("وضعیت گزارش به‌روزرسانی شد.");
        }
        return;
      }

      const fontBtn = e.target.closest("[data-font]");
      if (fontBtn) {
        state.preferences.fontSize = fontBtn.dataset.font;
        saveState();
        applyPreferences();
        return;
      }
    });

    // دکمه‌های بنر داده نمونه
    document.getElementById("btn-reset-demo").addEventListener("click", resetSampleData);
    document.getElementById("btn-clear-demo").addEventListener("click", clearAllSampleData);

    // اسکرول به فیلترها
    document.getElementById("hero-go-filter").addEventListener("click", () => {
      document.getElementById("explore-filters").scrollIntoView({
        behavior: state.preferences.reducedMotion ? "auto" : "smooth"
      });
      document.getElementById("filter-search").focus();
    });

    // تغییر حالت روشن/تاریک و ابزارهای دسترس‌پذیری
    document.getElementById("btn-theme-toggle").addEventListener("click", () => {
      state.preferences.theme = state.preferences.theme === "dark" ? "light" : "dark";
      saveState();
      applyPreferences();
    });

    document.getElementById("btn-a11y-toggle").addEventListener("click", (e) => {
      const panel = document.getElementById("a11y-panel");
      const open = panel.hidden;
      panel.hidden = !open;
      e.currentTarget.setAttribute("aria-expanded", String(open));
    });

    document.getElementById("btn-contrast-toggle").addEventListener("click", () => {
      state.preferences.contrast = state.preferences.contrast === "high" ? "normal" : "high";
      saveState();
      applyPreferences();
    });

    document.getElementById("btn-motion-toggle").addEventListener("click", () => {
      state.preferences.reducedMotion = !state.preferences.reducedMotion;
      saveState();
      applyPreferences();
    });

    // فیلترهای کاوش رویداد
    ["filter-search", "filter-city", "filter-language", "filter-price", "filter-status", "filter-family-only"].forEach(
      (id) => {
        document.getElementById(id).addEventListener("input", renderEvents);
        document.getElementById(id).addEventListener("change", renderEvents);
      }
    );

    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      document.getElementById("filter-search").value = "";
      document.getElementById("filter-city").value = "";
      document.getElementById("filter-language").value = "";
      document.getElementById("filter-price").value = "";
      document.getElementById("filter-status").value = "";
      document.getElementById("filter-family-only").checked = false;
      selectedCategory = "";
      renderCategoryStrip();
      renderEvents();
    });

    // فیلترهای مکان
    ["venue-filter-city", "venue-filter-amenity"].forEach((id) => {
      document.getElementById(id).addEventListener("change", renderVenues);
    });
    document.getElementById("btn-open-add-venue").addEventListener("click", openAddVenueModal);

    // جست‌وجو، فیلتر و پیشنهاد ساخت گروه
    ["group-search", "group-filter-city", "group-filter-topic"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", renderGroups);
      el.addEventListener("change", renderGroups);
    });
    document.getElementById("btn-reset-group-filters").addEventListener("click", () => {
      document.getElementById("group-search").value = "";
      document.getElementById("group-filter-city").value = "";
      document.getElementById("group-filter-topic").value = "";
      renderGroups();
    });
    document.getElementById("btn-create-group").addEventListener("click", openCreateGroupModal);

    // ویزارد ساخت رویداد
    document.getElementById("evt-venue-mode").addEventListener("change", updateVenueModeUI);
    document.getElementById("evt-price-type").addEventListener("change", updatePriceModeUI);

    document.getElementById("btn-wizard-next").addEventListener("click", () => {
      if (!validateWizardStep(wizardStep)) return;
      if (wizardStep < 4) {
        wizardStep += 1;
        updateWizardUI();
      }
    });

    document.getElementById("btn-wizard-prev").addEventListener("click", () => {
      if (wizardStep > 1) {
        wizardStep -= 1;
        updateWizardUI();
      }
    });

    document.getElementById("btn-wizard-draft").addEventListener("click", () => {
      createEventFromWizard(true);
    });

    document.getElementById("event-wizard-form").addEventListener("submit", (e) => {
      e.preventDefault();
      createEventFromWizard(false);
    });

    // بستن مودال
    document.getElementById("btn-modal-close").addEventListener("click", closeModal);
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.getElementById("modal-backdrop").hidden) {
        closeModal();
      }
    });
  }

  /* -------------------- آغاز برنامه -------------------- */
  function init() {
    applyPreferences();
    initSelectOptions();
    bindEvents();
    updateReportsBadge();
    updateWizardUI();
    updateVenueModeUI();
    updatePriceModeUI();
    renderEvents();
  }

  // Small public bridge for the separate email-auth module; app state remains private.
  window.DorehamiUI = Object.freeze({ openModal, closeModal, showToast });

  document.addEventListener("DOMContentLoaded", init);
})();
