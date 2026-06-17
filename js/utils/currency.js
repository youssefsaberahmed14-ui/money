/**
 * @fileoverview Currency formatting and parsing utilities for CashFlow.
 * All currency operations default to Egyptian Pound (EGP).
 * Uses Intl.NumberFormat for locale-aware formatting.
 * @module utils/currency
 */

/** @constant {string} Default currency symbol */
export const CURRENCY_SYMBOL = 'EGP';

/**
 * Formats a numeric amount into a locale-aware currency string.
 *
 * @param {number} amount - The monetary value to format.
 * @param {string} [currency='EGP'] - ISO 4217 currency code.
 * @returns {string} Formatted currency string, e.g. 'EGP 1,234.56'.
 *
 * @example
 * formatCurrency(1234.56);       // 'EGP 1,234.56'
 * formatCurrency(-500);          // '-EGP 500.00'
 * formatCurrency(0);             // 'EGP 0.00'
 */
export function formatCurrency(amount, currency = 'EGP') {
  if (amount == null || isNaN(amount)) {
    return `${currency} 0.00`;
  }

  try {
    const formatter = new Intl.NumberFormat('en-EG', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return formatter.format(amount);
  } catch {
    // Fallback if Intl is unavailable or currency code is invalid
    const sign = amount < 0 ? '-' : '';
    const abs = Math.abs(amount).toFixed(2);
    const parts = abs.split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${sign}${currency} ${intPart}.${parts[1]}`;
  }
}

/**
 * Parses a currency-formatted string back into a number.
 * Strips all non-numeric characters except digits, dots, and minus signs.
 *
 * @param {string} str - The currency string to parse.
 * @returns {number} The parsed numeric value, or 0 if parsing fails.
 *
 * @example
 * parseCurrency('EGP 1,234.56');  // 1234.56
 * parseCurrency('-EGP 500.00');   // -500
 * parseCurrency('$1,000');        // 1000
 * parseCurrency('invalid');       // 0
 */
export function parseCurrency(str) {
  if (str == null) return 0;

  const cleaned = String(str).replace(/[^0-9.\-]/g, '');

  if (!cleaned || cleaned === '-' || cleaned === '.') {
    return 0;
  }

  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Formats a number in compact notation (K, M, B).
 * Useful for dashboard summaries and limited-space displays.
 *
 * @param {number} amount - The value to format.
 * @returns {string} Compact string representation, e.g. '1.2K', '3.4M'.
 *
 * @example
 * formatCompact(999);       // '999'
 * formatCompact(1200);      // '1.2K'
 * formatCompact(1500000);   // '1.5M'
 * formatCompact(2300000000);// '2.3B'
 * formatCompact(-4500);     // '-4.5K'
 */
export function formatCompact(amount) {
  if (amount == null || isNaN(amount)) return '0';

  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    return `${sign}${parseFloat(val.toFixed(1))}B`;
  }

  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}${parseFloat(val.toFixed(1))}M`;
  }

  if (abs >= 1_000) {
    const val = abs / 1_000;
    return `${sign}${parseFloat(val.toFixed(1))}K`;
  }

  return `${sign}${parseFloat(abs.toFixed(1))}`;
}
