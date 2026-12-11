const EVENT_CATEGORIES = Object.freeze([
  'concert',
  'conference',
  'sports',
  'theatre',
  'workshop',
  'other',
]);

const EVENT_LIMITS = Object.freeze({
  MAX_PRICE_PAISE: 100000000,
  MAX_CAPACITY: 1000000,
});

module.exports = {
  EVENT_CATEGORIES,
  EVENT_LIMITS,
};
