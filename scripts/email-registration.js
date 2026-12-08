/*
 * ثبت ایمیل دورهمی
 *
 * فرم به‌طور پیش‌فرض نمایشی است: هیچ ایمیلی را در localStorage نمی‌نویسد
 * و هیچ درخواستی نمی‌فرستد. برای اتصال واقعی، فقط نشانی HTTPS یک
 * سرویس سمت‌سرور امن را در data-endpoint قرار دهید؛ هرگز کلید محرمانه
 * یا اطلاعات دسترسی Google را در این فایل/HTML نگذارید.
 */
(function () {
  "use strict";

  const form = document.getElementById("email-registration-form");
  if (!form) return;

  const emailInput = document.getElementById("email-signup-address");
  const consentInput = document.getElementById("email-signup-consent");
  const submitButton = form.querySelector("[type='submit']");
  const submitLabel = document.getElementById("email-signup-submit-label");
  const spinner = form.querySelector(".email-signup-spinner");
  const status = document.getElementById("email-signup-status");
  const defaultLabel = submitLabel.textContent;

  function setStatus(message, kind) {
    status.textContent = message;
    status.className = `email-signup-status is-${kind}`;
    status.hidden = false;
  }

  function clearStatus() {
    status.textContent = "";
    status.className = "email-signup-status";
    status.hidden = true;
  }

  function setBusy(isBusy) {
    form.setAttribute("aria-busy", String(isBusy));
    submitButton.disabled = isBusy;
    submitLabel.textContent = isBusy ? "در حال ثبت…" : defaultLabel;
    spinner.hidden = !isBusy;
  }

  function clearInvalidState() {
    emailInput.removeAttribute("aria-invalid");
    consentInput.removeAttribute("aria-invalid");
  }

  function validate() {
    clearInvalidState();
    const email = emailInput.value.trim();
    emailInput.value = email;

    if (!email) {
      emailInput.setAttribute("aria-invalid", "true");
      setStatus("لطفاً نشانی ایمیل را وارد کن.", "error");
      emailInput.focus();
      return null;
    }

    if (email.length > 254 || !emailInput.checkValidity()) {
      emailInput.setAttribute("aria-invalid", "true");
      setStatus("نشانی ایمیل درست به نظر نمی‌رسد؛ آن را بررسی کن.", "error");
      emailInput.focus();
      return null;
    }

    if (!consentInput.checked) {
      consentInput.setAttribute("aria-invalid", "true");
      setStatus("برای ثبت ایمیل، رضایت به دریافت همین اطلاع‌رسانی‌ها لازم است.", "error");
      consentInput.focus();
      return null;
    }

    return email.toLowerCase();
  }

  function getSecureEndpoint() {
    const configured = (form.dataset.endpoint || "").trim();
    if (!configured) return "";

    const endpoint = new URL(configured, window.location.href);
    if (endpoint.protocol !== "https:") {
      throw new Error("Email registration endpoint must use HTTPS.");
    }
    return endpoint.href;
  }

  async function readJson(response) {
    try {
      return await response.json();
    } catch (_error) {
      return null;
    }
  }

  function showDemoStatus() {
    return new Promise((resolve) => {
      window.setTimeout(() => {
        setStatus(
          "این نسخهٔ نمایشی هنوز به سرویس امن وصل نیست؛ ایمیلی ثبت یا ارسال نشد.",
          "info"
        );
        form.reset();
        clearInvalidState();
        resolve();
      }, 300);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();

    const email = validate();
    if (!email) return;

    let endpoint;
    try {
      endpoint = getSecureEndpoint();
    } catch (_error) {
      setStatus("اتصال امن آماده نیست؛ فعلاً ایمیلی ثبت نشد.", "error");
      return;
    }

    setBusy(true);
    try {
      if (!endpoint) {
        await showDemoStatus();
        return;
      }

      const response = await window.fetch(endpoint, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent: true })
      });
      const result = await readJson(response);
      const code = result && (result.code || result.status);

      if (response.status === 409 || code === "already_registered" || code === "duplicate") {
        setStatus("این ایمیل قبلاً ثبت شده است؛ ردیف تکراری ساخته نشد.", "success");
        form.reset();
        clearInvalidState();
        return;
      }

      if (response.status === 429) {
        setStatus("درخواست‌های پیاپی بیش از حد است؛ کمی بعد دوباره تلاش کن.", "error");
        return;
      }

      if (!response.ok || !result || result.ok !== true) {
        setStatus("ثبت ایمیل انجام نشد؛ لطفاً کمی بعد دوباره تلاش کن.", "error");
        return;
      }

      setStatus("ایمیلت برای خبررسانی ثبت شد. راه لغو اشتراک در هر پیام خواهد بود.", "success");
      form.reset();
      clearInvalidState();
    } catch (_error) {
      setStatus("ارتباط با سرویس ثبت ایمیل برقرار نشد؛ کمی بعد دوباره تلاش کن.", "error");
    } finally {
      setBusy(false);
    }
  });

  emailInput.addEventListener("input", () => {
    emailInput.removeAttribute("aria-invalid");
    if (status.classList.contains("is-error")) clearStatus();
  });

  consentInput.addEventListener("change", () => {
    consentInput.removeAttribute("aria-invalid");
    if (status.classList.contains("is-error")) clearStatus();
  });
})();
