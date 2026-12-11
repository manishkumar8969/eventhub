const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/**
 * Formats integer paise into INR currency display (e.g., 49900 -> "₹499.00").
 */
export const formatPaiseToINR = (paise) => {
  const safePaise = Number.isFinite(Number(paise)) ? Number(paise) : 0;
  return INR_FORMATTER.format(safePaise / 100);
};

/**
 * Parses a decimal rupee string (up to 2 decimals) into integer paise.
 * Returns null if invalid or negative.
 */
export const rupeesInputToPaise = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  if (!trimmed || !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [wholePart, decimalPart = ''] = trimmed.split('.');
  const paddedDecimals = decimalPart.padEnd(2, '0');
  const paise = Number(wholePart) * 100 + Number(paddedDecimals);
  return Number.isSafeInteger(paise) ? paise : null;
};

/**
 * Formats integer paise into a plain decimal string for form inputs.
 */
export const paiseToRupeesInput = (paise) => {
  const safePaise = Number.isFinite(Number(paise)) ? Number(paise) : 0;
  return (safePaise / 100).toFixed(2);
};

/**
 * Converts YYYY-MM-DD bounds to ISO-8601 strings anchored to Asia/Kolkata (+05:30).
 */
export const istDateRangeToIsoBounds = (startDateStr, endDateStr) => {
  return {
    startDate: startDateStr ? `${startDateStr}T00:00:00+05:30` : undefined,
    endDate: endDateStr ? `${endDateStr}T23:59:59+05:30` : undefined,
  };
};

/**
 * Converts HTML datetime-local value (YYYY-MM-DDTHH:mm) to +05:30 ISO datetime.
 */
export const istDateTimeInputToIso = (localDateTime) => {
  if (!localDateTime) return '';
  return `${localDateTime}:00+05:30`;
};

/**
 * Converts a UTC ISO datetime string into an Asia/Kolkata datetime-local input value (YYYY-MM-DDTHH:mm).
 */
export const isoToIstDateTimeInput = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
};

/**
 * Formats a UTC ISO datetime string for readable display in Asia/Kolkata (IST).
 */
export const formatEventDateIST = (isoString) => {
  if (!isoString) return 'Date unavailable';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return `${IST_DATE_FORMATTER.format(date)} IST`;
};

/**
 * Classifies Axios errors, distinguishing ambiguous timeouts/network failures from server responses.
 */
export const parseApiError = (error, fallbackMessage = 'Something went wrong') => {
  if (!error?.response || error?.code === 'ECONNABORTED') {
    return {
      isAmbiguous: true,
      message:
        'Network error or request timeout. Please refresh and verify your latest bookings and seat inventory before retrying.',
    };
  }

  const data = error.response.data;
  if (data?.errors?.length) {
    return {
      isAmbiguous: false,
      message: data.errors.map((item) => item.message).join(' • '),
    };
  }

  return {
    isAmbiguous: false,
    message: data?.message || fallbackMessage,
  };
};
