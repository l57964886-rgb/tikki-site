"use strict";

/**
 * Minimal Telegram Bot API client.  Node 18+ provides fetch, so the bot
 * has no npm dependencies.
 */
class TelegramApi {
  constructor(options) {
    this.token = options.token;
    this.apiBase = String(options.apiBase || "https://api.telegram.org").replace(/\/+$/, "");
  }

  async call(method, params, timeoutMs) {
    const url = `${this.apiBase}/bot${this.token}/${method}`;
    const timeout = timeoutMs || 20000;
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params || {}),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      const wrapped = new Error(`Telegram ${method}: ${error.message}`);
      wrapped.network = true;
      throw wrapped;
    }
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(`Telegram ${method}: invalid JSON (${response.status})`);
    }
    if (!data.ok) {
      const error = new Error(
        `Telegram ${method}: ${data.description || "request failed"}`
        + ` (${data.error_code || response.status})`
      );
      error.code = data.error_code;
      error.description = data.description;
      throw error;
    }
    return data.result;
  }

  async getMe() {
    return this.call("getMe", {});
  }

  async getUpdates(offset, timeoutSeconds) {
    return this.call("getUpdates", {
      offset,
      timeout: timeoutSeconds,
      allowed_updates: ["message", "callback_query", "pre_checkout_query"],
    }, (timeoutSeconds + 10) * 1000);
  }

  async sendMessage(chatId, text, options) {
    return this.call("sendMessage", Object.assign({
      chat_id: chatId,
      text,
    }, options || {}));
  }

  async editMessageText(chatId, messageId, text, options) {
    return this.call("editMessageText", Object.assign({
      chat_id: chatId,
      message_id: messageId,
      text,
    }, options || {}));
  }

  async answerCallbackQuery(callbackQueryId, text, showAlert) {
    return this.call("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      text: text || "",
      show_alert: showAlert === true,
    });
  }

  async answerPreCheckoutQuery(preCheckoutQueryId, ok, errorMessage) {
    const params = { pre_checkout_query_id: preCheckoutQueryId, ok: ok === true };
    if (!ok && errorMessage) {
      params.error_message = errorMessage;
    }
    return this.call("answerPreCheckoutQuery", params);
  }

  async sendInvoice(params) {
    return this.call("sendInvoice", params);
  }

  async refundStarPayment(userId, telegramPaymentChargeId) {
    return this.call("refundStarPayment", {
      user_id: userId,
      telegram_payment_charge_id: telegramPaymentChargeId,
    });
  }

  async setMyCommands(commands, scope) {
    return this.call("setMyCommands", {
      commands,
      scope,
    });
  }

  async deleteWebhook() {
    return this.call("deleteWebhook", { drop_pending_updates: false });
  }
}

module.exports = { TelegramApi };
