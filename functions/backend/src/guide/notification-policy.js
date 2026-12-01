'use strict';

const ALWAYS_NOTIFY = new Set(['Delay', 'Itinerary change']);
function shouldNotifyParent({ type, sentToday = 0, dailyLimit = 3 }) { return ALWAYS_NOTIFY.has(type) || sentToday < dailyLimit; }
module.exports = { shouldNotifyParent, ALWAYS_NOTIFY };
