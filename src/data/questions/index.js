import { q001SumifsRevenue } from './q001-sumifs-revenue.js';
import { q002IndexMatchLookup } from './q002-index-match-lookup.js';
import { q003TextCleaningIfs } from './q003-text-cleaning-ifs.js';
import { q004CountifsOrders } from './q004-countifs-orders.js';
import { q005VlookupExact } from './q005-vlookup-exact.js';
import { q006MidRightSku } from './q006-mid-right-sku.js';
import { q007SumIfBonus } from './q007-sum-if-bonus.js';
import { q008IndexMatch2way } from './q008-index-match-2way.js';
import { q009IferrorVlookup } from './q009-iferror-vlookup.js';
import { q010XlookupReverse } from './q010-xlookup-reverse.js';
import { q011IferrorDivMargin } from './q011-iferror-div-margin.js';
import { q012XlookupIferrorCombo } from './q012-xlookup-iferror-combo.js';
import { q013RoundMargin } from './q013-round-margin.js';
import { q014SumproductWeighted } from './q014-sumproduct-weighted.js';
import { q015IfSumifsCommission } from './q015-if-sumifs-commission.js';
import { q016CleanLookupCombo } from './q016-clean-lookup-combo.js';

export const QUESTION_BANK = Object.freeze([
  q001SumifsRevenue,
  q002IndexMatchLookup,
  q003TextCleaningIfs,
  q004CountifsOrders,
  q005VlookupExact,
  q006MidRightSku,
  q007SumIfBonus,
  q008IndexMatch2way,
  q009IferrorVlookup,
  q010XlookupReverse,
  q011IferrorDivMargin,
  q012XlookupIferrorCombo,
  q013RoundMargin,
  q014SumproductWeighted,
  q015IfSumifsCommission,
  q016CleanLookupCombo,
]);

/**
 * Look up a question by id.
 * @param {string} id
 */
export function getQuestionById(id) {
  return QUESTION_BANK.find((q) => q.id === id) ?? null;
}
