/**
 * Shared subscription access checks for auth middleware and login/profile responses.
 */

const { getPricingForCompany, getLifetimeAmount } = require('../config/billing');

function getSubscriptionBlock(company) {
  if (!company) {
    return null;
  }

  if (company.billingType === 'lifetime' && company.subscriptionStatus === 'active') {
    return null;
  }

  const { subscriptionStatus, trialEndDate } = company;

  if (['expired', 'cancelled', 'past_due'].includes(subscriptionStatus)) {
    return {
      code: 'SUBSCRIPTION_EXPIRED',
      message:
        subscriptionStatus === 'past_due'
          ? 'Your subscription payment is overdue. Please renew to continue.'
          : 'Your company subscription has expired. Please renew to continue.',
      subscriptionStatus,
    };
  }

  if (subscriptionStatus === 'trialing' && trialEndDate) {
    const now = new Date();
    if (now > new Date(trialEndDate)) {
      return {
        code: 'TRIAL_ENDED',
        message: 'Your free trial has ended. Please subscribe to continue.',
        subscriptionStatus,
        trialEndDate,
      };
    }
  }

  const { subscriptionEndDate } = company;
  if (subscriptionStatus === 'active' && subscriptionEndDate) {
    const now = new Date();
    if (now > new Date(subscriptionEndDate)) {
      return {
        code: 'SUBSCRIPTION_EXPIRED',
        message: 'Your billing period has ended. Please renew to continue.',
        subscriptionStatus: 'expired',
      };
    }
  }

  return null;
}

function isSubscriptionExemptPath(req) {
  const path = (req.originalUrl || req.url || '').split('?')[0];

  const exemptPatterns = [
    /^\/api\/auth\//,
    /^\/api\/companies\/\d+\/subscription/,
    /^\/api\/companies\/webhooks\/paystack$/,
    /^\/api\/users\/profile$/,
    /^\/api\/contact\//,
  ];

  return exemptPatterns.some((pattern) => pattern.test(path));
}

function buildSubscriptionPayload(company) {
  if (!company) {
    return {
      requiresRenewal: false,
      code: null,
      message: null,
      company: null,
    };
  }

  const block = getSubscriptionBlock(company);
  const { currency, region, regionLabel, pricing } = getPricingForCompany(company);
  const companyData = {
    id: company.id,
    name: company.name,
    slug: company.slug,
    country: company.country,
    subscriptionPlan: company.subscriptionPlan,
    subscriptionStatus: company.subscriptionStatus,
    trialEndDate: company.trialEndDate,
    subscriptionEndDate: company.subscriptionEndDate,
    billingCycle: company.billingCycle,
    billingType: company.billingType || 'recurring',
    lifetimePurchasedAt: company.lifetimePurchasedAt || null,
    currency,
    region,
    regionLabel,
  };

  if (company.lifetimeOfferEnabled && company.billingType !== 'lifetime') {
    companyData.lifetimeOfferEnabled = true;
    companyData.lifetimeAmount = getLifetimeAmount(company);
  }

  if (company.billingType === 'lifetime') {
    companyData.lifetimeOfferEnabled = false;
  }

  return {
    requiresRenewal: !!block,
    code: block?.code || null,
    message: block?.message || null,
    company: companyData,
  };
}

module.exports = {
  getSubscriptionBlock,
  isSubscriptionExemptPath,
  buildSubscriptionPayload,
};
