"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const {
  normalizePromoCode,
  isValidPromoCode,
  discountFor,
  isPromoAvailable,
  createPromo,
  formatPromoLine,
} = require("./promo.cjs");
const { issueLicense } = require("./issue_license.cjs");

const PUBLIC_KEY = fs.readFileSync(
  path.join(__dirname, "public_key.pem"),
  "utf8"
);

function esc(value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeBindingCode(value) {
  return String(value === undefined || value === null ? "" : value)
    .trim()
    .replace(/[\s-]/g, "")
    .toLowerCase();
}

function isValidBindingCode(code) {
  return /^[0-9a-f]{16}$/.test(code);
}

function formatCode(code) {
  return String(code || "").toUpperCase().replace(/(.{4})(?=.)/g, "$1-");
}

function randomId() {
  return crypto.randomBytes(8).toString("hex");
}

function verifyIssuedLicense(code) {
  try {
    const parts = String(code || "").split(".");
    if (parts.length !== 3 || parts[0] !== "CHP1") {
      return false;
    }
    const payload = Buffer.from(parts[1], "base64url");
    const signature = Buffer.from(parts[2], "base64url");
    return crypto.verify("sha256", payload, PUBLIC_KEY, signature);
  } catch (ignored) {
    return false;
  }
}

function normalizeGiftCode(value) {
  return String(value === undefined || value === null ? "" : value)
    .trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function formatGiftCode(code) {
  const c = normalizeGiftCode(code);
  if (c.length <= 4) return c;
  return c.slice(0, 4) + "-" + c.slice(4, 8) + (c.length > 8 ? "-" + c.slice(8) : "");
}

function randomGiftCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += alphabet[crypto.randomInt(alphabet.length)];
  return "GIFT" + s;
}

function modeLabel(mode) {
  return mode === "device" ? "устройство" : "аккаунт";
}

function statusLabel(status) {
  if (status === "paid") return "оплачен";
  if (status === "pending") return "ожидает оплаты";
  if (status === "refunded") return "возврат";
  if (status === "paid_error") return "ошибка выдачи";
  if (status === "failed") return "ошибка счёта";
  return status || "неизвестно";
}

class PremiumBotCore {
  constructor(options) {
    this.api = options.api;
    this.store = options.store;
    this.config = options.config;
    this.logger = options.logger || console;
    this.issueLicense = options.issueLicense || issueLicense;
    this.sessions = new Map();
    this.gift = options.gift || null;
  }

  now() {
    return Date.now();
  }

  isAdmin(userId) {
    return this.config.adminIds.includes(Number(userId));
  }

  getSession(userId) {
    const session = this.sessions.get(Number(userId));
    if (!session) {
      return null;
    }
    if (session.expiresAt && session.expiresAt <= this.now()) {
      this.sessions.delete(Number(userId));
      return null;
    }
    return session;
  }

  newSession(userId, chatId) {
    const now = this.now();
    const session = {
      userId: Number(userId),
      chatId,
      state: "choose_mode",
      createdAt: now,
      expiresAt: now + this.config.sessionTtlMinutes * 60 * 1000,
      bindingMode: null,
      bindingCode: null,
      promoCode: null,
      purchaseId: null,
    };
    this.sessions.set(Number(userId), session);
    return session;
  }

  async send(chatId, text, keyboard) {
    const params = {
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };
    if (keyboard) {
      params.reply_markup = { inline_keyboard: keyboard };
    }
    return this.api.sendMessage(chatId, text, params);
  }

  async notifyAdmins(text) {
    for (const adminId of this.config.adminIds) {
      try {
        await this.send(adminId, text);
      } catch (error) {
        this.logger.warn("admin notification failed:", error.message);
      }
    }
  }

  async handleUpdate(update) {
    if (!update) {
      return;
    }
    if (update.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
      return;
    }
    if (update.pre_checkout_query) {
      await this.handlePreCheckoutQuery(update.pre_checkout_query);
      return;
    }
    if (update.message) {
      if (update.message.successful_payment) {
        await this.handleSuccessfulPayment(update.message);
      } else if (update.message.text) {
        await this.handleMessage(update.message);
      }
    }
  }

  async handleMessage(message) {
    const from = message.from;
    const chat = message.chat || {};
    if (!from || from.is_bot) {
      return;
    }
    if (chat.type && chat.type !== "private") {
      await this.send(chat.id, "Покупка Premium проходит только в личном чате с ботом.");
      return;
    }
    const text = String(message.text || "").trim();
    if (!text) {
      return;
    }
    if (text.startsWith("/")) {
      await this.handleCommand(message, text);
      return;
    }
    const session = this.getSession(from.id);
    if (!session) {
      await this.send(chat.id, "Чтобы купить Premium, нажмите /buy.");
      return;
    }
    if (session.state === "await_code") {
      await this.handleBindingCode(session, text, chat.id);
      return;
    }
    if (session.state === "await_promo") {
      await this.applyPromo(session, text, chat.id);
      return;
    }
    if (session.state === "invoice_sent") {
      await this.send(
        chat.id,
        "Счёт уже отправлен. Оплатите его в чате или начните новую покупку командой /buy."
      );
      return;
    }
    if (session.state === "choose_mode") {
      await this.send(chat.id, "Сначала выберите привязку кнопкой в сообщении выше.");
      return;
    }
    await this.sendSummary(session, chat.id);
  }

  parseCommand(text) {
    const match = text.match(/^\/([A-Za-z0-9_]+)(?:@[^\s]+)?(?:\s+([\s\S]*))?$/);
    if (!match) {
      return { command: "", rest: "", args: [] };
    }
    const rest = String(match[2] || "").trim();
    return {
      command: match[1].toLowerCase(),
      rest,
      args: rest ? rest.split(/\s+/) : [],
    };
  }

  async handleCommand(message, text) {
    const from = message.from;
    const chatId = message.chat.id;
    const parsed = this.parseCommand(text);
    const userId = from.id;

    if (parsed.command === "start") {
      if (parsed.args[0] && parsed.args[0].toLowerCase() === "buy") {
        await this.startPurchase(userId, chatId);
      } else {
        await this.sendWelcome(chatId);
      }
      return;
    }
    if (parsed.command === "buy" || parsed.command === "premium") {
      await this.startPurchase(userId, chatId);
      return;
    }
    if (parsed.command === "cancel") {
      const cancelled = this.sessions.get(Number(userId));
      this.sessions.delete(Number(userId));
      await this.send(chatId, cancelled && cancelled.giftCode ? "Активация подарка отменена." : "Покупка отменена.");
      return;
    }
    if (parsed.command === "help") {
      await this.sendHelp(chatId);
      return;
    }
    if (parsed.command === "id") {
      await this.send(chatId, `Ваш Telegram ID: <code>${userId}</code>`);
      return;
    }
    if (parsed.command === "orders") {
      await this.sendOrders(userId, chatId);
      return;
    }
    if (parsed.command === "promo") {
      const session = this.getSession(userId);
      if (!session || !session.bindingCode) {
        await this.send(chatId, "Сначала нажмите /buy, выберите привязку и пришлите код.");
        return;
      }
      if (session.state === "invoice_sent") {
        await this.send(chatId, "Счёт уже отправлен. Начните новую покупку через /buy.");
        return;
      }
      if (parsed.rest) {
        await this.applyPromo(session, parsed.rest, chatId);
      } else {
        session.state = "await_promo";
        await this.send(chatId, "Пришлите промокод одним сообщением.");
      }
      return;
    }

    if (parsed.command === "redeem") {
      await this.startGiftRedeem(message, parsed);
      return;
    }

    const adminCommands = [
      "promo_new",
      "promo_list",
      "promo_del",
      "promo_reset",
      "retry",
      "sales",
      "gift_new",
      "gift_list",
      "gift_del",
    ];
    if (adminCommands.includes(parsed.command)) {
      if (!this.isAdmin(userId)) {
        await this.send(chatId, "Эта команда только для администратора.");
        return;
      }
      await this.handleAdminCommand(parsed.command, parsed.args, chatId);
      return;
    }

    await this.send(chatId, "Неизвестная команда. Нажмите /help.");
  }

  async sendWelcome(chatId) {
    const title = esc(this.config.productTitle);
    await this.send(
      chatId,
      [
        `<b>${title}</b>`,
        "Разовая лицензия без подписки: Cherry Vault, Cherry Notes и Supporter badge.",
        "Покупка проходит здесь: оплата звёздами Telegram, после оплаты бот сразу пришлёт код активации.",
        "Нажмите «Купить Premium», чтобы начать.",
      ].join("\n\n"),
      [[{ text: "Купить Premium", callback_data: "buy" }]]
    );
  }

  async sendHelp(chatId) {
    await this.send(
      chatId,
      [
        "<b>Как купить Premium Cherry</b>",
        "1. Нажмите /buy и выберите привязку: к аккаунту или к устройству.",
        "2. Пришлите 16-символьный код из приложения TikTok Cherry → Premium Cherry.",
        "3. При необходимости введите промокод.",
        "4. Оплатите счёт звёздами Telegram — бот выдаст код активации.",
        "",
        "Код аккаунта работает на нескольких устройствах с тем же TikTok-аккаунтом. Код устройства привязан к одному телефону.",
        "Промокод даёт скидку на покупку. Пароль TikTok, cookies и 2FA не нужны.",
        "",
        "/orders — посмотреть уже купленные лицензии.",
        "/redeem КОД — активировать подарочный код Premium.",
        "/id — узнать свой Telegram ID для настройки админ-доступа.",
      ].join("\n")
    );
  }

  async startPurchase(userId, chatId) {
    this.newSession(userId, chatId);
    await this.send(
      chatId,
      [
        "<b>Купить Premium Cherry</b>",
        "Выберите, к чему привязать лицензию:",
        "• <b>Аккаунт</b> — работает на нескольких телефонах с этим TikTok-аккаунтом. Подходит для подарка.",
        "• <b>Устройство</b> — только этот телефон.",
      ].join("\n"),
      [
        [{ text: "На аккаунт", callback_data: "mode:account" }],
        [{ text: "На устройство", callback_data: "mode:device" }],
        [{ text: "Отмена", callback_data: "cancel" }],
      ]
    );
  }

  async handleBindingPrompt(session, chatId) {
    session.state = "await_code";
    if (session.bindingMode === "device") {
      await this.send(
        chatId,
        [
          "Пришлите <b>код устройства</b> из приложения:",
          "Настройки TikTok Cherry → Premium Cherry → «Код устройства».",
          "Это 16 символов, например <code>ABCD-EF01-2345-6789</code>.",
        ].join("\n"),
        [[{ text: "Отмена", callback_data: "cancel" }]]
      );
    } else {
      await this.send(
        chatId,
        [
          "Пришлите <b>код аккаунта</b> из приложения:",
          "Настройки TikTok Cherry → Premium Cherry → «Код аккаунта».",
          "Это 16 символов, например <code>ABCD-EF01-2345-6789</code>. Это не пароль.",
        ].join("\n"),
        [[{ text: "Отмена", callback_data: "cancel" }]]
      );
    }
  }

  async handleBindingCode(session, text, chatId) {
    const code = normalizeBindingCode(text);
    if (!isValidBindingCode(code)) {
      await this.send(
        chatId,
        "Не похоже на код. Нужно ровно 16 латинских hex-символов (0–9, a–f), дефисы можно не вводить."
      );
      return;
    }
    session.bindingCode = code;
    if (session.giftCode) {
      await this.finishGift(session, chatId);
      return;
    }
    session.state = "summary";
    await this.sendSummary(session, chatId);
  }

  async startGiftRedeem(message, parsed) {
    const userId = message.from && message.from.id;
    const chatId = message.chat && message.chat.id;
    if (!this.gift) {
      await this.send(chatId, "Подарочные коды не подключены.");
      return;
    }
    const code = normalizeGiftCode(parsed.args[0]);
    if (!code) {
      await this.send(chatId, "Формат: <code>/redeem КОД</code>");
      return;
    }
    let got = null;
    try { got = await this.gift.get(code); } catch (e) { this.logger.error("gift get error:", e.message); }
    const item = got && got.ok ? got.item : null;
    if (!item || Number(item.revoked) === 1 || item.used_at) {
      await this.send(chatId, "Подарочный код не найден, отозван или уже использован.");
      return;
    }
    const session = this.newSession(userId, chatId);
    session.giftCode = code;
    session.userName = String((message.from && (message.from.username || message.from.first_name)) || "").slice(0, 64);
    await this.send(chatId, [
      "<b>Подарочный Premium Cherry</b>",
      "Код принят. Выберите, к чему привязать лицензию:",
      "• <b>Аккаунт</b> — работает на нескольких телефонах с этим TikTok-аккаунтом.",
      "• <b>Устройство</b> — только этот телефон.",
    ].join("\n"), [
      [{ text: "На аккаунт", callback_data: "mode:account" }],
      [{ text: "На устройство", callback_data: "mode:device" }],
      [{ text: "Отмена", callback_data: "cancel" }],
    ]);
  }

  async finishGift(session, chatId) {
    if (!this.gift) {
      await this.send(chatId, "Подарочные коды не подключены.");
      return;
    }
    let license;
    try {
      license = this.issueLicense(session.bindingCode, { mode: session.bindingMode });
      if (!verifyIssuedLicense(license)) throw new Error("generated license signature did not verify");
    } catch (failure) {
      this.logger.error("gift license generation failed:", failure.message);
      await this.send(chatId, "Не удалось создать код активации. Автор уже уведомлён; напишите ему.");
      await this.notifyAdmins(`Подарочный код <code>${esc(formatGiftCode(session.giftCode))}</code> не активирован: ${esc(failure.message)}`);
      return;
    }
    let claimed = null;
    try {
      claimed = await this.gift.claim({
        code: session.giftCode, userId: session.userId, userName: session.userName || "",
        bindingMode: session.bindingMode, bindingCode: session.bindingCode, license,
      });
    } catch (e) { this.logger.error("gift claim error:", e.message); }
    if (!claimed || !claimed.ok) {
      this.sessions.delete(Number(session.userId));
      await this.send(chatId, "Подарочный код уже использован или отозван. Начните заново — /redeem КОД.");
      return;
    }
    this.sessions.delete(Number(session.userId));
    await this.sendLicense(chatId, {
      bindingMode: session.bindingMode, bindingCode: session.bindingCode, license, finalPrice: 0, gift: true,
    }, false);
    await this.notifyAdmins(`Подарочный Premium активирован: код <code>${esc(formatGiftCode(session.giftCode))}</code>, ${modeLabel(session.bindingMode)} <code>${esc(formatCode(session.bindingCode))}</code>, пользователь ${session.userId}${session.userName ? " @" + esc(session.userName) : ""}.`);
  }

  quote(session) {
    const now = this.now();
    const promos = this.store.loadPromos();
    const purchases = this.store.loadPurchases();
    let promo = null;
    let droppedCode = null;
    if (session.promoCode) {
      const candidate = promos[session.promoCode];
      if (candidate && isPromoAvailable(candidate, purchases, now)) {
        promo = candidate;
      } else {
        droppedCode = session.promoCode;
        session.promoCode = null;
      }
    }
    const basePrice = this.config.priceStars;
    const pricing = promo
      ? discountFor(promo, basePrice)
      : { discount: 0, finalPrice: basePrice };
    return { promo, pricing, basePrice, droppedCode };
  }

  summaryKeyboard(session, quote) {
    const rows = [
      [{ text: quote.pricing.finalPrice <= 0 ? "Получить бесплатно" : `Оплатить ${quote.pricing.finalPrice} ⭐`, callback_data: "pay" }],
    ];
    if (quote.promo) {
      rows.push([
        { text: "Другой промокод", callback_data: "promo" },
        { text: "Убрать", callback_data: "clear_promo" },
      ]);
    } else {
      rows.push([{ text: "Промокод", callback_data: "promo" }]);
    }
    rows.push([{ text: "Отмена", callback_data: "cancel" }]);
    return rows;
  }

  async sendSummary(session, chatId) {
    if (!session.bindingMode || !session.bindingCode) {
      await this.startPurchase(session.userId, chatId);
      return;
    }
    const quote = this.quote(session);
    const priceLabel = quote.pricing.finalPrice <= 0 ? "бесплатно" : quote.pricing.finalPrice + " ⭐";
    const lines = [
      "<b>Проверьте заказ</b>",
      `Привязка: <b>${modeLabel(session.bindingMode)}</b> · <code>${esc(formatCode(session.bindingCode))}</code>`,
      `Цена: ${quote.basePrice} ⭐`,
    ];
    if (quote.promo) {
      lines.push(`Промокод <code>${esc(quote.promo.code)}</code>: −${quote.pricing.discount} ⭐`);
      lines.push(`<b>К оплате: ${priceLabel}</b>`);
    } else {
      lines.push(`<b>К оплате: ${priceLabel}</b>`);
    }
    if (quote.droppedCode) {
      lines.push(`Промокод <code>${esc(quote.droppedCode)}</code> больше недоступен.`);
    }
    lines.push(quote.pricing.finalPrice <= 0 ? "Нажмите «Получить бесплатно» — бот сразу выдаст код активации." : "После оплаты бот выдаст код активации Premium Cherry.");
    await this.send(
      chatId,
      lines.join("\n"),
      this.summaryKeyboard(session, quote)
    );
  }

  async applyPromo(session, text, chatId) {
    if (!session.bindingCode) {
      await this.send(chatId, "Сначала выберите привязку и пришлите 16-символьный код.");
      return;
    }
    const code = normalizePromoCode(text);
    if (!isValidPromoCode(code)) {
      await this.send(chatId, "Некорректный формат промокода.");
      return;
    }
    const promos = this.store.loadPromos();
    const purchase = this.store.loadPurchases();
    const promo = promos[code];
    if (!promo) {
      await this.send(chatId, "Промокод не найден.");
      return;
    }
    if (!isPromoAvailable(promo, purchase, this.now())) {
      await this.send(chatId, "Промокод неактивен, истёк или уже использован.");
      return;
    }
    session.promoCode = code;
    session.state = "summary";
    await this.sendSummary(session, chatId);
  }

  async handlePay(session, chatId) {
    if (!session.bindingMode || !session.bindingCode) {
      await this.send(chatId, "Сначала выберите привязку и пришлите код. /buy");
      return;
    }
    if (session.state === "invoice_sent") {
      await this.send(
        chatId,
        "Счёт уже отправлен. Оплатите его в этом чате или начните новую покупку /buy."
      );
      return;
    }
    const quote = this.quote(session);
    if (quote.droppedCode) {
      await this.send(
        chatId,
        `Промокод <code>${esc(quote.droppedCode)}</code> больше недоступен. Показана цена без скидки.`
      );
      await this.sendSummary(session, chatId);
      return;
    }

    const now = this.now();
    const purchase = {
      id: randomId(),
      userId: Number(session.userId),
      chatId,
      username: null,
      bindingMode: session.bindingMode,
      bindingCode: session.bindingCode,
      originalPrice: quote.basePrice,
      discount: quote.pricing.discount,
      finalPrice: quote.pricing.finalPrice,
      promoCode: quote.promo ? quote.promo.code : null,
      currency: "XTR",
      status: "pending",
      createdAt: now,
      reservationExpiresAt: quote.promo
        ? now + this.config.reservationMinutes * 60 * 1000
        : 0,
      paidAt: 0,
      license: null,
      telegramPaymentChargeId: null,
      providerPaymentChargeId: null,
      refundedAt: 0,
      refundReason: null,
    };
    const purchases = this.store.loadPurchases();
    purchases.push(purchase);
    this.store.savePurchases(purchases);

    if (purchase.finalPrice <= 0) {
      const freePromos = this.store.loadPromos();
      const freePromo = purchase.promoCode ? freePromos[purchase.promoCode] : null;
      let freeLicense;
      try {
        freeLicense = this.issueLicense(purchase.bindingCode, { mode: purchase.bindingMode });
        if (!verifyIssuedLicense(freeLicense)) {
          throw new Error("generated license signature did not verify");
        }
      } catch (failure) {
        this.logger.error("free license generation failed for", purchase.id, failure.message);
        purchase.status = "paid_error";
        purchase.paidAt = now;
        purchase.error = failure.message;
        this.store.savePurchases(purchases);
        await this.send(chatId, "Не удалось создать код активации. Автор уже уведомлён; напишите ему.");
        await this.notifyAdmins(
          `Бесплатный заказ <code>${esc(purchase.id)}</code> не выдан: ${esc(failure.message)}`
        );
        return;
      }
      purchase.status = "paid";
      purchase.license = freeLicense;
      purchase.paidAt = now;
      if (freePromo) {
        freePromo.usedCount = (Number(freePromo.usedCount) || 0) + 1;
        this.store.savePromos(freePromos);
      }
      this.store.savePurchases(purchases);
      this.sessions.delete(Number(session.userId));
      await this.sendLicense(chatId, purchase, false);
      await this.notifyAdmins(
        `Бесплатный Premium Cherry: заказ <code>${esc(purchase.id)}</code>, `
        + `${modeLabel(purchase.bindingMode)} <code>${esc(formatCode(purchase.bindingCode))}</code>`
        + (purchase.promoCode ? `, промокод <code>${esc(purchase.promoCode)}</code>` : "")
        + "."
      );
      return;
    }

    session.state = "invoice_sent";
    session.purchaseId = purchase.id;
    try {
      await this.api.sendInvoice({
        chat_id: chatId,
        title: this.config.productTitle,
        description: [
          "Разовая лицензия Premium Cherry.",
          `Привязка: ${modeLabel(purchase.bindingMode)}.`,
          "После оплаты бот выдаст код активации.",
        ].join(" "),
        payload: "prem:" + purchase.id,
        currency: "XTR",
        prices: [
          { label: this.config.productTitle, amount: purchase.finalPrice },
        ],
      });
    } catch (error) {
      this.logger.error("sendInvoice failed:", error.message);
      if (error.network) {
        // The request may or may not have created an invoice.  Keep the
        // purchase record so a late successful_payment can still be honoured.
        session.state = "invoice_sent";
        purchase.error = error.message;
        const current = this.store.loadPurchases();
        const stored = current.find((item) => item.id === purchase.id);
        if (stored) {
          stored.error = error.message;
          this.store.savePurchases(current);
        }
        await this.send(
          chatId,
          "Не удалось подтвердить отправку счёта. Если сообщение со счётом появилось — "
          + "оплатите его; иначе начните заново через /buy."
        );
        return;
      }
      purchase.status = "failed";
      purchase.error = error.message;
      const current = this.store.loadPurchases();
      const stored = current.find((item) => item.id === purchase.id);
      if (stored) {
        stored.status = "failed";
        stored.error = error.message;
        this.store.savePurchases(current);
      }
      session.state = "summary";
      await this.send(
        chatId,
        "Не удалось отправить счёт. Попробуйте ещё раз или свяжитесь с автором."
      );
    }
  }

  async handleCallbackQuery(query) {
    const queryId = query.id;
    try {
      await this.api.answerCallbackQuery(queryId);
    } catch (error) {
      this.logger.warn("answerCallbackQuery failed:", error.message);
    }
    const from = query.from;
    const message = query.message;
    if (!from || !message || !message.chat) {
      return;
    }
    if (message.chat.type && message.chat.type !== "private") {
      return;
    }
    const chatId = message.chat.id;
    const userId = from.id;
    const data = String(query.data || "");

    if (data === "buy") {
      await this.startPurchase(userId, chatId);
      return;
    }
    if (data === "cancel") {
      const cancelled = this.sessions.get(Number(userId));
      this.sessions.delete(Number(userId));
      await this.send(chatId, cancelled && cancelled.giftCode ? "Активация подарка отменена." : "Покупка отменена.");
      return;
    }
    if (data.startsWith("mode:")) {
      const session = this.getSession(userId);
      if (!session) {
        await this.send(chatId, "Сессия истекла. Нажмите /buy, чтобы начать заново.");
        return;
      }
      const mode = data.slice("mode:".length);
      if (mode !== "account" && mode !== "device") {
        return;
      }
      session.bindingMode = mode;
      session.promoCode = null;
      await this.handleBindingPrompt(session, chatId);
      return;
    }
    if (data === "promo") {
      const session = this.getSession(userId);
      if (!session || !session.bindingCode) {
        await this.send(chatId, "Сначала нажмите /buy и пришлите код.");
        return;
      }
      if (session.state === "invoice_sent") {
        await this.send(chatId, "Счёт уже отправлен. Начните новую покупку через /buy.");
        return;
      }
      session.state = "await_promo";
      await this.send(chatId, "Пришлите промокод одним сообщением.");
      return;
    }
    if (data === "clear_promo") {
      const session = this.getSession(userId);
      if (!session) {
        await this.send(chatId, "Сессия истекла.");
        return;
      }
      if (session.state === "invoice_sent") {
        await this.send(chatId, "Счёт уже отправлен. Начните новую покупку через /buy.");
        return;
      }
      session.promoCode = null;
      session.state = "summary";
      await this.sendSummary(session, chatId);
      return;
    }
    if (data === "pay") {
      const session = this.getSession(userId);
      if (!session) {
        await this.send(chatId, "Сессия истекла. Нажмите /buy, чтобы начать заново.");
        return;
      }
      await this.handlePay(session, chatId);
    }
  }

  async handlePreCheckoutQuery(query) {
    const payment = this.findPurchaseByPayload(query.invoice_payload);
    let error = null;
    if (!payment) {
      error = "Заказ не найден.";
    } else {
      const now = this.now();
      const promos = this.store.loadPromos();
      const promo = payment.promoCode ? promos[payment.promoCode] : null;
      if (payment.status !== "pending") {
        error = "Счёт уже обработан.";
      } else if (Number(query.from && query.from.id) !== Number(payment.userId)) {
        error = "Счёт принадлежит другому пользователю.";
      } else if (query.currency !== "XTR") {
        error = "Неверная валюта платежа.";
      } else if (Number(query.total_amount) !== Number(payment.finalPrice)) {
        error = "Сумма счёта не совпадает.";
      } else if (promo && Number(promo.usedCount) >= Number(promo.maxUses)) {
        error = "Промокод уже использован. Начните покупку заново — /buy.";
      }
    }
    try {
      await this.api.answerPreCheckoutQuery(query.id, !error, error || undefined);
    } catch (failure) {
      this.logger.error("answerPreCheckoutQuery failed:", failure.message);
    }
    if (error) {
      this.logger.warn("pre_checkout rejected:", error);
    }
  }

  findPurchaseByPayload(payload) {
    if (!payload || !String(payload).startsWith("prem:")) {
      return null;
    }
    const id = String(payload).slice("prem:".length);
    return this.store.loadPurchases().find((purchase) => purchase.id === id) || null;
  }

  async handleSuccessfulPayment(message) {
    const payment = message.successful_payment;
    const userId = message.from && message.from.id;
    const chatId = message.chat && message.chat.id;
    if (!payment || !userId) {
      return;
    }
    const payloadPurchase = this.findPurchaseByPayload(payment.invoice_payload);
    if (!payloadPurchase) {
      this.logger.error("successful_payment for unknown payload:", payment.invoice_payload);
      await this.notifyAdmins(
        `Не найден заказ для платежа <code>${esc(payment.telegram_payment_charge_id)}</code>.`
      );
      return;
    }
    const purchases = this.store.loadPurchases();
    const purchase = purchases.find((item) => item.id === payloadPurchase.id);
    if (!purchase) {
      return;
    }
    if (purchase.status === "paid") {
      if (purchase.license) {
        await this.sendLicense(chatId || purchase.chatId, purchase, true);
      }
      return;
    }
    if (purchase.status === "refunded") {
      await this.send(
        chatId || purchase.chatId,
        "Этот платёж был возвращён, лицензия не выдана."
      );
      return;
    }

    if (Number(purchase.userId) !== Number(userId)
        || payment.currency !== "XTR"
        || Number(payment.total_amount) !== Number(purchase.finalPrice)) {
      this.logger.error("successful_payment mismatch for order", purchase.id);
      await this.notifyAdmins(
        `Платёж не совпал с заказом <code>${esc(purchase.id)}</code>: `
        + `${esc(payment.total_amount)} ${esc(payment.currency)}.`
      );
      try {
        await this.api.refundStarPayment(
          userId,
          payment.telegram_payment_charge_id
        );
      } catch (failure) {
        this.logger.error("refund of mismatched payment failed:", failure.message);
      }
      purchase.status = "refunded";
      purchase.refundReason = "payment_mismatch";
      purchase.refundedAt = this.now();
      this.store.savePurchases(purchases);
      await this.send(
        chatId || purchase.chatId,
        "Платёж не совпал с заказом; он возвращён. Начните покупку заново — /buy."
      );
      return;
    }

    const promos = this.store.loadPromos();
    const promo = purchase.promoCode ? promos[purchase.promoCode] : null;
    if (promo && Number(promo.usedCount) >= Number(promo.maxUses)) {
      this.logger.warn("promo exhausted for", purchase.id, purchase.promoCode);
      try {
        await this.api.refundStarPayment(
          userId,
          payment.telegram_payment_charge_id
        );
        purchase.status = "refunded";
        purchase.refundReason = "promo_exhausted";
        purchase.refundedAt = this.now();
        purchase.telegramPaymentChargeId = payment.telegram_payment_charge_id;
        this.store.savePurchases(purchases);
        this.sessions.delete(Number(userId));
        await this.send(
          chatId || purchase.chatId,
          "Промокод уже использован, поэтому оплата возвращена. Начните покупку заново — /buy."
        );
        await this.notifyAdmins(
          `Возврат из-за исчерпанного промокода <code>${esc(purchase.promoCode)}</code>, `
          + `заказ <code>${esc(purchase.id)}</code>.`
        );
        return;
      } catch (failure) {
        this.logger.error("promo refund failed, honouring order:", failure.message);
      }
    }

    let license;
    try {
      license = this.issueLicense(purchase.bindingCode, {
        mode: purchase.bindingMode,
      });
      if (!verifyIssuedLicense(license)) {
        throw new Error("generated license signature did not verify");
      }
    } catch (failure) {
      this.logger.error("license generation failed for", purchase.id, failure.message);
      purchase.status = "paid_error";
      purchase.paidAt = this.now();
      purchase.telegramPaymentChargeId = payment.telegram_payment_charge_id;
      purchase.providerPaymentChargeId = payment.provider_payment_charge_id || null;
      purchase.error = failure.message;
      this.store.savePurchases(purchases);
      await this.send(
        chatId || purchase.chatId,
        "Оплата получена, но код активации не удалось создать. Автор уже уведомлён; напишите ему."
      );
      await this.notifyAdmins(
        `Оплата по заказу <code>${esc(purchase.id)}</code> получена, но лицензия не сгенерирована: `
        + `${esc(failure.message)}`
      );
      return;
    }

    purchase.status = "paid";
    purchase.license = license;
    purchase.paidAt = this.now();
    purchase.telegramPaymentChargeId = payment.telegram_payment_charge_id;
    purchase.providerPaymentChargeId = payment.provider_payment_charge_id || null;
    if (promo) {
      promo.usedCount = (Number(promo.usedCount) || 0) + 1;
      this.store.savePromos(promos);
    }
    this.store.savePurchases(purchases);
    const activeSession = this.sessions.get(Number(userId));
    if (!activeSession || activeSession.purchaseId === purchase.id) {
      this.sessions.delete(Number(userId));
    }
    await this.sendLicense(chatId || purchase.chatId, purchase, false);
    await this.notifyAdmins(
      `Продажа Premium Cherry: заказ <code>${esc(purchase.id)}</code>, `
      + `${modeLabel(purchase.bindingMode)} <code>${esc(formatCode(purchase.bindingCode))}</code>, `
      + `${purchase.finalPrice} ⭐`
      + (purchase.promoCode ? `, промокод <code>${esc(purchase.promoCode)}</code>` : "")
      + "."
    );
  }

  async sendLicense(chatId, purchase, repeat) {
    const target = purchase.bindingMode === "device" ? "устройству" : "аккаунту";
    await this.send(
      chatId,
      [
        repeat ? "<b>Код активации Premium Cherry</b>" : (purchase.gift ? "Premium Cherry активирован по подарочному коду." : (Number(purchase.finalPrice) <= 0 ? "Premium Cherry выдан бесплатно по промокоду." : "Оплата получена. Premium Cherry готов к активации.")),
        `Лицензия выпущена для ${target} <code>${esc(formatCode(purchase.bindingCode))}</code>.`,
        "<b>Код активации:</b>",
        `<code>${esc(purchase.license)}</code>`,
        "Введите его: TikTok Cherry → Premium Cherry → поле кода → «Активировать».",
        "Код бессрочный и привязан к выбранному аккаунту или устройству.",
      ].join("\n")
    );
  }

  async sendOrders(userId, chatId) {
    const purchases = this.store.loadPurchases()
      .filter((purchase) => Number(purchase.userId) === Number(userId))
      .sort((left, right) => Number(right.createdAt) - Number(left.createdAt))
      .slice(0, 5);
    if (!purchases.length) {
      await this.send(chatId, "Заказов пока нет. Нажмите /buy, чтобы купить Premium.");
      return;
    }
    const lines = ["<b>Ваши заказы</b>"];
    for (const purchase of purchases) {
      lines.push("");
      lines.push(
        `${modeLabel(purchase.bindingMode)} <code>${esc(formatCode(purchase.bindingCode))}</code> · `
        + `${esc(statusLabel(purchase.status))}`
      );
      if (purchase.status === "paid" && purchase.license) {
        lines.push(`<code>${esc(purchase.license)}</code>`);
      } else if (purchase.status === "pending") {
        lines.push("Счёт ожидает оплаты.");
      }
    }
    await this.send(chatId, lines.join("\n"));
  }

  async handleAdminCommand(command, args, chatId) {
    if (command === "gift_new") {
      if (!this.gift) {
        await this.send(chatId, "Подарочные коды не подключены.");
        return;
      }
      const count = Math.min(50, Math.max(1, parseInt(args[0] || "5", 10) || 5));
      const codes = [];
      const seen = new Set();
      while (codes.length < count) {
        const c = randomGiftCode();
        if (!seen.has(c)) { seen.add(c); codes.push(c); }
      }
      let res = null;
      try {
        res = await this.gift.create(codes.map(c => ({ code: c, createdAt: this.now(), createdBy: chatId })), chatId);
      } catch (e) { this.logger.error("gift create error:", e.message); }
      if (!res || !res.ok) {
        await this.send(chatId, "Не удалось создать подарочные коды.");
        return;
      }
      await this.send(chatId, [
        "<b>Подарочные коды Premium Cherry</b>",
        "Одноразовые, без срока. Получатель вводит в боте: <code>/redeem КОД</code>",
        "",
        ...codes.map(c => `<code>${formatGiftCode(c)}</code>`),
      ].join("\n"));
      return;
    }
    if (command === "gift_list") {
      if (!this.gift) {
        await this.send(chatId, "Подарочные коды не подключены.");
        return;
      }
      let res = null;
      try { res = await this.gift.list(); } catch (e) { this.logger.error("gift list error:", e.message); }
      const items = res && res.ok && Array.isArray(res.items) ? res.items : [];
      if (!items.length) {
        await this.send(chatId, "Подарочных кодов пока нет.");
        return;
      }
      const lines = ["<b>Подарочные коды</b>"];
      for (const item of items.slice(0, 50)) {
        let status;
        if (Number(item.revoked) === 1) status = "отозван";
        else if (item.used_at) status = "использован" + (item.used_by ? " (id " + item.used_by + (item.used_by_name ? ", @" + item.used_by_name : "") + ")" : "");
        else status = "не использован";
        lines.push(`<code>${esc(formatGiftCode(item.code))}</code> — ${esc(status)}`);
      }
      await this.send(chatId, lines.join("\n"));
      return;
    }
    if (command === "gift_del") {
      if (!this.gift) {
        await this.send(chatId, "Подарочные коды не подключены.");
        return;
      }
      if (!args[0]) {
        await this.send(chatId, "Формат: <code>/gift_del КОД</code>");
        return;
      }
      const code = normalizeGiftCode(args[0]);
      let res = null;
      try { res = await this.gift.revoke(code); } catch (e) { this.logger.error("gift revoke error:", e.message); }
      if (res && res.ok) await this.send(chatId, `Подарочный код <code>${esc(formatGiftCode(code))}</code> отозван (если не был использован).`);
      else await this.send(chatId, "Не получилось отозвать код.");
      return;
    }
    if (command === "promo_new") {
      if (args.length < 3) {
        await this.send(
          chatId,
          "Формат: <code>/promo_new КОД percent|fixed ЗНАЧЕНИЕ [ИСПОЛЬЗОВАНИЙ] [ДНЕЙ]</code>\n"
          + "Пример: <code>/promo_new CHERRY20 percent 20 1 30</code>"
        );
        return;
      }
      const promos = this.store.loadPromos();
      const code = normalizePromoCode(args[0]);
      if (promos[code]) {
        await this.send(chatId, `Промокод <code>${esc(code)}</code> уже существует.`);
        return;
      }
      try {
        const promo = createPromo({
          code,
          type: args[1],
          value: args[2],
          uses: args[3] === undefined ? this.config.promoDefaultUses : args[3],
          days: args[4] === undefined ? this.config.promoDefaultDays : args[4],
          priceStars: this.config.priceStars,
          now: this.now(),
        });
        promos[promo.code] = promo;
        this.store.savePromos(promos);
        await this.send(
          chatId,
          `Промокод создан: <code>${esc(promo.code)}</code>\n`
          + `Скидка: ${promo.type === "percent" ? promo.value + "%" : promo.value + " ⭐"}\n`
          + `Использований: ${promo.maxUses}\n`
          + `Срок: ${promo.expiresAt ? new Date(promo.expiresAt).toISOString().slice(0, 10) : "бессрочно"}`
        );
      } catch (error) {
        await this.send(chatId, "Ошибка: " + esc(error.message));
      }
      return;
    }

    if (command === "promo_list") {
      const promos = this.store.loadPromos();
      const purchases = this.store.loadPurchases();
      const now = this.now();
      const list = Object.values(promos)
        .sort((left, right) => Number(left.createdAt) - Number(right.createdAt))
        .slice(0, 30);
      if (!list.length) {
        await this.send(chatId, "Промокодов пока нет.");
        return;
      }
      const lines = ["<b>Промокоды</b>"];
      for (const promo of list) {
        lines.push(esc(formatPromoLine(promo, purchases, now)));
      }
      await this.send(chatId, lines.join("\n"));
      return;
    }

    if (command === "promo_del" || command === "promo_reset") {
      if (!args[0]) {
        await this.send(chatId, `Укажите код: /${command} КОД`);
        return;
      }
      const code = normalizePromoCode(args[0]);
      const promos = this.store.loadPromos();
      const promo = promos[code];
      if (!promo) {
        await this.send(chatId, "Промокод не найден.");
        return;
      }
      if (command === "promo_del") {
        promo.active = false;
        this.store.savePromos(promos);
        await this.send(chatId, `Промокод <code>${esc(code)}</code> выключен.`);
      } else {
        promo.usedCount = 0;
        promo.active = true;
        this.store.savePromos(promos);
        await this.send(
          chatId,
          `Промокод <code>${esc(code)}</code> сброшен (использований: 0). Срок действия не изменён.`
        );
      }
      return;
    }

    if (command === "sales") {
      const purchases = this.store.loadPurchases()
        .sort((left, right) => Number(right.createdAt) - Number(left.createdAt))
        .slice(0, 20);
      if (!purchases.length) {
        await this.send(chatId, "Продаж пока нет.");
        return;
      }
      const paid = purchases.filter((purchase) => purchase.status === "paid");
      const revenue = paid.reduce((sum, purchase) => sum + Number(purchase.finalPrice || 0), 0);
      const lines = [
        "<b>Последние заказы</b>",
        `Оплачено: ${paid.length} · ${revenue} ⭐`,
      ];
      for (const purchase of purchases) {
        lines.push(
          `${esc(purchase.id)} · ${esc(statusLabel(purchase.status))} · ${purchase.finalPrice}⭐ · `
          + `${modeLabel(purchase.bindingMode)} <code>${esc(formatCode(purchase.bindingCode))}</code>`
          + (purchase.promoCode ? ` · promo ${esc(purchase.promoCode)}` : "")
        );
      }
      await this.send(chatId, lines.join("\n"));
      return;
    }

    if (command === "retry") {
      if (!args[0]) {
        await this.send(chatId, "Формат: <code>/retry ID_ЗАКАЗА</code>");
        return;
      }
      const purchases = this.store.loadPurchases();
      const purchase = purchases.find((item) => item.id === args[0]);
      if (!purchase) {
        await this.send(chatId, "Заказ не найден.");
        return;
      }
      if (purchase.status === "paid" && purchase.license) {
        await this.send(chatId, "Этот заказ уже оплачен и код выдан.");
        return;
      }
      if (purchase.status !== "paid_error") {
        await this.send(
          chatId,
          `Повторить выдачу можно только для статуса «ошибка выдачи». Сейчас: ${esc(statusLabel(purchase.status))}.`
        );
        return;
      }
      let license;
      try {
        license = this.issueLicense(purchase.bindingCode, {
          mode: purchase.bindingMode,
        });
        if (!verifyIssuedLicense(license)) {
          throw new Error("generated license signature did not verify");
        }
      } catch (error) {
        await this.send(chatId, "Не удалось повторно выпустить код: " + esc(error.message));
        return;
      }
      purchase.status = "paid";
      purchase.license = license;
      purchase.error = null;
      const promos = this.store.loadPromos();
      if (purchase.promoCode && promos[purchase.promoCode]) {
        promos[purchase.promoCode].usedCount =
          (Number(promos[purchase.promoCode].usedCount) || 0) + 1;
        this.store.savePromos(promos);
      }
      this.store.savePurchases(purchases);
      await this.sendLicense(purchase.chatId || purchase.userId, purchase, false);
      await this.send(chatId, `Заказ <code>${esc(purchase.id)}</code> дообработан, код отправлен покупателю.`);
    }
  }
}

module.exports = {
  PremiumBotCore,
  verifyIssuedLicense,
  normalizeBindingCode,
  isValidBindingCode,
  formatCode,
};
