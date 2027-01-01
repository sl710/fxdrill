import { q001SumifsRevenue } from './q001-sumifs-revenue.js';
import { q002IndexMatchLookup } from './q002-index-match-lookup.js';
import { q003TextCleaningIfs } from './q003-text-cleaning-ifs.js';

export const QUESTION_BANK = Object.freeze([
  q001SumifsRevenue,
  q002IndexMatchLookup,
  q003TextCleaningIfs,
]);

/**
 * Look up a question by id.
 * @param {string} id
 */
export function getQuestionById(id) {
  return QUESTION_BANK.find((q) => q.id === id) ?? null;
}
