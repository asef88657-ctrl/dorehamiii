/*
  Passwordless email OTP for the static Dorehami demo.
  The Supabase session is held in memory only; no auth token or email is written to localStorage.
  Group/event demo data is still local and is not synced by this auth module.
*/
(function () {
  "use strict";

  const config = window.DOREHAMI_SUPABASE_CONFIG || {};
  let activeSession = null;
  let pendingEmail = "";

  const OTP_LENGTH = Number(config.emailOtpLength) || 8;
  const baseUrl = String(config.url || "").replace(/\/+$/, "");

  function normalizeDigits(value) {
    return String(value || "")
      .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  }

  function setStatus(message, kind) {
    const status = document.getElementById("auth-status");
    if (!status) return;
    status.textContent = message;
    status.hidden = false;
    status.classList.toggle("is-error", kind === "error");
    status.classList.toggle("is-success", kind === "success");
  }

  function clearStatus() {
    const status = document.getElementById("auth-status");
    if (!status) return;
    status.textContent = "";
    status.hidden = true;
    status.classList.remove("is-error", "is-success");
  }

  async function authPost(endpoint, body, accessToken) {
    if (!baseUrl || !config.publishableKey) {
      const err = new Error("پیکربندی عمومی Supabase پیدا نشد.");
      err.status = 0;
      throw err;
    }

    let response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/${endpoint}`, {
        method: "POST",
        headers: {
          apikey: config.publishableKey,
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify(body),
        cache: "no-store",
        credentials: "omit"
      });
    } catch (_) {
      const err = new Error("اتصال به سرویس ورود برقرار نشد. اتصال اینترنت را بررسی کن.");
      err.status = 0;
      throw err;
    }

    const raw = await response.text();
    let payload = {};
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch (_) {
      payload = {};
    }

    if (!response.ok) {
      const err = new Error(String(payload.msg || payload.message || "درخواست ورود ناموفق بود."));
      err.status = response.status;
      err.code = String(payload.code || payload.error_code || "");
      throw err;
    }
    return payload;
  }

  function friendlyError(error, stage) {
    if (error && error.status === 429) {
      return "محدودیت ارسال ایمیل فعال شده است؛ کمی بعد دوباره تلاش کن.";
    }
    if (stage === "send" && error && error.code === "email_address_not_authorized") {
      return "فرستندهٔ آزمایشی Supabase فقط به ایمیل اعضای سازمان پروژه می‌فرستد؛ برای این نشانی باید SMTP سفارشی تنظیم شود.";
    }
    if (stage === "verify" && error && (error.status === 400 || error.status === 422)) {
      return "کد معتبر نیست یا زمان استفاده از آن گذشته است. کد تازه بگیر و دوباره امتحان کن.";
    }
    if (error && error.status === 0) {
      return error.message || "اتصال برقرار نشد.";
    }
    return stage === "send"
      ? "ارسال کد ممکن نشد. ایمیل را بررسی کن و کمی بعد دوباره تلاش کن."
      : "ورود انجام نشد. کد را بررسی کن یا کد تازه بگیر.";
  }

  function modalMarkup() {
    return `
      <div class="auth-flow">
        <p class="auth-intro">ایمیل را وارد کن؛ برای ورود یا ساخت حساب، کد یک‌بارمصرف به همان ایمیل ارسال می‌شود.</p>

        <form id="auth-email-form" novalidate>
          <div class="field">
            <label for="auth-email">نشانی ایمیل</label>
            <input id="auth-email" name="email" type="email" dir="ltr" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" required />
          </div>
          <button class="btn btn-primary auth-submit" id="auth-send-code" type="submit">ارسال کد یک‌بارمصرف</button>
        </form>

        <form id="auth-code-form" hidden novalidate>
          <p id="auth-code-help" class="section-subtitle"></p>
          <div class="field">
            <label for="auth-code">کد یک‌بارمصرف</label>
            <input id="auth-code" name="token" type="text" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="8" aria-describedby="auth-code-hint" required />
            <small id="auth-code-hint" class="field-hint">کد ۸ رقمی را از ایمیل کپی کن.</small>
          </div>
          <div class="auth-actions">
            <button class="btn btn-primary" id="auth-verify-code" type="submit">تأیید و ورود</button>
            <button class="btn btn-ghost" id="auth-resend-code" type="button">ارسال دوباره</button>
            <button class="btn btn-ghost" id="auth-change-email" type="button">ویرایش ایمیل</button>
          </div>
        </form>

        <div id="auth-status" class="auth-status" role="status" aria-live="polite" hidden></div>

        <div class="auth-note" role="note">
          <strong>یک تنظیم ایمیل هنوز لازم است:</strong>
          در Supabase Dashboard، بخش Authentication → Email Templates → Magic Link را طوری تغییر بده که به‌جای پیوند، متغیر <code>{{ .Token }}</code> را نمایش دهد. قالب فعلی پروژه پیوند می‌فرستد، نه کد عددی؛ تا آن تغییر انجام نشود، ورود با کد کامل نیست.
        </div>
        <p class="auth-footnote">ورود به‌تنهایی دسترسی حضوری را فعال نمی‌کند. گروه‌ها و رویدادهای این نمونه هنوز دادهٔ نمایشیِ همین مرورگرند؛ مسیرهای واقعی فقط پس از تأیید سن و اتصال کامل بک‌اند فعال می‌شوند.</p>
      </div>
    `;
  }

  function refreshAuthButton() {
    const button = document.getElementById("btn-auth-open");
    const label = document.getElementById("auth-button-label");
    if (!button || !label) return;
    const email = activeSession && activeSession.user ? activeSession.user.email : "";
    label.textContent = email ? "حساب من" : "ورود";
    button.setAttribute("aria-label", email ? `حساب کاربری واردشده: ${email}` : "ورود با کد یک‌بارمصرف ایمیل");
  }

  function setBusy(button, busy, busyText) {
    if (!button) return;
    if (busy && !button.dataset.originalText) button.dataset.originalText = button.textContent;
    button.disabled = busy;
    button.textContent = busy ? busyText : (button.dataset.originalText || button.textContent);
    if (!busy) delete button.dataset.originalText;
  }

  function showSignedIn() {
    const email = activeSession && activeSession.user ? activeSession.user.email : "ایمیل تأیید شد";
    window.DorehamiUI.openModal("ورود با ایمیل", `
      <div class="auth-flow">
        <p class="auth-success-title">ورود انجام شد.</p>
        <p class="auth-intro" dir="ltr">${escapeText(email)}</p>
        <p class="auth-footnote">نشست این نمونه فقط تا وقتی همین صفحه باز است در حافظه نگه داشته می‌شود؛ با بارگذاری دوبارهٔ صفحه باید دوباره کد بگیری. هیچ توکن ورود در localStorage ذخیره نمی‌شود.</p>
        <div class="auth-actions">
          <button class="btn btn-ghost" id="auth-sign-out" type="button">خروج</button>
        </div>
      </div>
    `);
    document.getElementById("auth-sign-out").addEventListener("click", signOut);
  }

  function escapeText(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function signOut() {
    const session = activeSession;
    activeSession = null;
    refreshAuthButton();
    if (session && session.accessToken) {
      try {
        await authPost("logout", {}, session.accessToken);
      } catch (_) {
        // The in-memory session is cleared even if the remote logout request fails.
      }
    }
    window.DorehamiUI.closeModal();
    window.DorehamiUI.showToast("از حساب خارج شدی.");
  }

  function openAuthDialog() {
    if (activeSession) {
      showSignedIn();
      return;
    }

    window.DorehamiUI.openModal("ورود با کد ایمیل", modalMarkup());
    const emailForm = document.getElementById("auth-email-form");
    const codeForm = document.getElementById("auth-code-form");
    const emailInput = document.getElementById("auth-email");
    const codeInput = document.getElementById("auth-code");
    const sendButton = document.getElementById("auth-send-code");
    const verifyButton = document.getElementById("auth-verify-code");
    const resendButton = document.getElementById("auth-resend-code");
    const codeHelp = document.getElementById("auth-code-help");

    emailInput.value = pendingEmail;
    emailInput.focus();

    async function requestCode(button) {
      clearStatus();
      const email = (emailInput.value || pendingEmail).trim();
      if (!email || !emailInput.checkValidity()) {
        emailInput.reportValidity();
        return;
      }

      pendingEmail = email;
      setBusy(button, true, "در حال ارسال…");
      try {
        // The project is configured to create an account on first verified email sign-in.
        await authPost("otp", { email, create_user: true });
        emailForm.hidden = true;
        codeForm.hidden = false;
        codeHelp.textContent = `کد ${OTP_LENGTH} رقمی برای ${email} درخواست شد.`;
        codeInput.value = "";
        codeInput.focus();
        setStatus("اگر قالب Magic Link روی کد تنظیم شده باشد، کد را در ایمیل می‌بینی.", "success");
      } catch (error) {
        setStatus(friendlyError(error, "send"), "error");
      } finally {
        setBusy(button, false);
      }
    }

    emailForm.addEventListener("submit", (event) => {
      event.preventDefault();
      requestCode(sendButton);
    });

    codeForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearStatus();
      const token = normalizeDigits(codeInput.value).replace(/\D/g, "").slice(0, OTP_LENGTH);
      codeInput.value = token;
      if (token.length !== OTP_LENGTH) {
        setStatus(`کد باید ${OTP_LENGTH} رقم داشته باشد.`, "error");
        codeInput.focus();
        return;
      }

      setBusy(verifyButton, true, "در حال بررسی…");
      try {
        const result = await authPost("verify", { email: pendingEmail, token, type: "email" });
        if (!result.access_token || !result.user) throw new Error("پاسخ ورود کامل نبود.");
        activeSession = {
          accessToken: result.access_token,
          user: { id: result.user.id, email: result.user.email || pendingEmail }
        };
        refreshAuthButton();
        window.DorehamiUI.closeModal();
        window.DorehamiUI.showToast("ورود با ایمیل انجام شد.");
      } catch (error) {
        setStatus(friendlyError(error, "verify"), "error");
      } finally {
        setBusy(verifyButton, false);
      }
    });

    document.getElementById("auth-code").addEventListener("input", (event) => {
      event.target.value = normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, OTP_LENGTH);
    });
    resendButton.addEventListener("click", () => requestCode(resendButton));
    document.getElementById("auth-change-email").addEventListener("click", () => {
      clearStatus();
      codeForm.hidden = true;
      emailForm.hidden = false;
      emailInput.focus();
    });
  }

  function init() {
    const openButton = document.getElementById("btn-auth-open");
    if (!openButton || !window.DorehamiUI) return;
    openButton.addEventListener("click", openAuthDialog);
    refreshAuthButton();
  }

  window.DorehamiAuth = Object.freeze({
    getAccessToken: () => activeSession ? activeSession.accessToken : null,
    getUser: () => activeSession && activeSession.user ? { ...activeSession.user } : null,
    signOut: () => signOut()
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
