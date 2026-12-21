"use strict";

function normalizePromoCode(value) {
  return String(value === undefined || value === null ? "" : value)
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

function isValidPromoCode(code) {
  return /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code);
}

function discountFor(promo, priceStars) {
  const value = Number(promo.value);
  if (promo.type === "percent") {
    const finalPrice = Math.max(0, Math.round(priceStars * (100 - value) / 100));
    return { discount: priceStars - finalPrice, finalPrice };
  }
  const finalPrice = Math.max(0, priceStars - value);
  return { discount: priceStars - finalPrice, finalPrice };
}

/**
 * Checks the promo limit, including pending invoices that have an active
 * reservation.  A pending purchase is counted until reservationExpiresAt;
 * after that its promo code may be sold to someone else (the old invoice
 * would then be refunded if it is paid too late).
 */
function isPromoAvailable(promo, purchases, now, excludePurchaseId) {
  if (!promo || promo.active === false) {
    return false;
  }
  if (promo.expiresAt && promo.expiresAt <= now) {
    return false;
  }
  const maxUses = Math.max(1, Number(promo.maxUses) || 1);
  const used = Math.max(0, Number(promo.usedCount) || 0);
  if (used >= maxUses) {
    return false;
  }
  let reserved = 0;
  for (const purchase of purchases) {
    if (purchase.status === "pending"
        && purchase.promoCode === promo.code
        && purchase.id !== excludePurchaseId
        && Number(purchase.reservationExpiresAt || 0) > now) {
      reserved++;
    }
  }
  return used + reserved < maxUses;
}

function createPromo(input) {
  const code = normalizePromoCode(input.code);
  if (!isValidPromoCode(code)) {
    throw new Error("Код должен быть 3–32 латинских буквы, цифры, _ или -");
  }
  const type = String(input.type || "").toLowerCase();
  if (type !== "percent" && type !== "fixed") {
    throw new Error("Тип скидки: percent или fixed");
  }
  const value = Number(input.value);
  const priceStars = Number(input.priceStars);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Размер скидки должен быть положительным числом");
  }
  if (type === "percent" && (value > 100 || Math.floor(value) !== value)) {
    throw new Error("Процент должен быть целым от 1 до 100");
  }
  if (type === "fixed"
      && (value > priceStars || Math.floor(value) !== value)) {
    throw new Error("Фиксированная скидка должна быть не больше цены");
  }
  const maxUses = Number(input.uses);
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) {
    throw new Error("Количество использований — от 1 до 100000");
  }
  const days = Number(input.days);
  if (!Number.isInteger(days) || days < 0 || days > 3650) {
    throw new Error("Срок действия — от 0 до 3650 дней (0 = без срока)");
  }
  const now = Number(input.now) || Date.now();
  return {
    code,
    type,
    value,
    maxUses,
    usedCount: 0,
    expiresAt: days > 0 ? now + days * 24 * 60 * 60 * 1000 : 0,
    active: true,
    createdAt: now,
  };
}

function promoLabel(promo) {
  return promo.type === "percent"
    ? `−${promo.value}%`
    : `−${promo.value} ⭐`;
}

function formatPromoLine(promo, purchases, now) {
  const available = isPromoAvailable(promo, purchases, now);
  const used = Number(promo.usedCount) || 0;
  const reserved = purchases.filter(
    (purchase) => purchase.status === "pending"
      && purchase.promoCode === promo.code
      && Number(purchase.reservationExpiresAt || 0) > now
  ).length;
  const expiry = promo.expiresAt
    ? new Date(promo.expiresAt).toISOString().slice(0, 10)
    : "бессрочно";
  return [
    promo.code,
    promo.type === "percent" ? `${promo.value}%` : `${promo.value}⭐`,
    `${used}/${promo.maxUses} использован`,
    reserved ? `резерв: ${reserved}` : "",
    `до ${expiry}`,
    promo.active === false ? "выключен" : (available ? "доступен" : "недоступен"),
  ].filter(Boolean).join(" · ");
}

module.exports = {
  normalizePromoCode,
  isValidPromoCode,
  discountFor,
  isPromoAvailable,
  createPromo,
  promoLabel,
  formatPromoLine,
};
