const PaystackPlan = require('../models/PaystackPlan');
const { PRICING, getPlanAmount, toPaystackAmount } = require('../config/billing');
const { createPlan } = require('./paystackService');

function buildPlanKey(currency, plan, billingCycle) {
  return `${currency}_${plan}_${billingCycle}`.toLowerCase();
}

function getPaystackInterval(billingCycle) {
  return billingCycle === 'yearly' ? 'annually' : 'monthly';
}

/**
 * Resolve or create a Paystack plan for the company's current selection.
 */
async function getOrCreatePaystackPlan(company) {
  const { currency, subscriptionPlan: plan, billingCycle } = company;
  const planKey = buildPlanKey(currency, plan, billingCycle);
  const amount = getPlanAmount(company);

  let cached = await PaystackPlan.findOne({ where: { planKey } });
  if (cached) {
    return cached.paystackPlanCode;
  }

  const paystackPlan = await createPlan({
    name: `Internalops ${plan} ${billingCycle} ${currency}`,
    amount,
    currency,
    interval: getPaystackInterval(billingCycle),
  });

  cached = await PaystackPlan.create({
    planKey,
    paystackPlanCode: paystackPlan.plan_code,
    currency,
    plan,
    billingCycle,
    amount,
  });

  return cached.paystackPlanCode;
}

module.exports = {
  buildPlanKey,
  getOrCreatePaystackPlan,
};
