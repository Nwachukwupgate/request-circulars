const { Op } = require('sequelize');
const { Company, Subscription, Payment, sequelize } = require('../models');
const { getPlanAmount, getLifetimeAmount, fromPaystackAmount, PLAN_LIMITS } = require('../config/billing');
const {
  fetchSubscription,
  listCustomerSubscriptions,
  disableSubscription,
} = require('./paystackService');

function addBillingPeriod(startDate, billingCycle) {
  const periodEnd = new Date(startDate);
  if (billingCycle === 'yearly') {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }
  return periodEnd;
}

async function getActiveSubscriptionRecord(companyId, transaction) {
  return Subscription.findOne({
    where: {
      companyId,
      status: { [Op.in]: ['active', 'past_due'] },
    },
    order: [['createdAt', 'DESC']],
  });
}

async function resolvePaystackSubscriptionCode(transaction) {
  if (transaction?.subscription?.subscription_code) {
    return transaction.subscription.subscription_code;
  }

  const customerCode = transaction?.customer?.customer_code;
  if (!customerCode) {
    return null;
  }

  const subscriptions = await listCustomerSubscriptions(customerCode);
  const active = subscriptions.find(
    (sub) => sub.status === 'active' || sub.status === 'non-renewing'
  );
  return active?.subscription_code || subscriptions[0]?.subscription_code || null;
}

/**
 * Link Paystack recurring subscription to our subscription record.
 */
async function linkPaystackSubscription({
  companyId,
  paystackSubscriptionCode,
  transaction,
}) {
  if (!paystackSubscriptionCode) {
    return null;
  }

  const company = await Company.findByPk(companyId);
  if (!company) {
    return null;
  }

  let subscription = await Subscription.findOne({
    where: {
      companyId,
      paystackSubscriptionCode,
    },
  });

  if (!subscription) {
    subscription = await getActiveSubscriptionRecord(companyId);
  }

  const paystackSub = await fetchSubscription(paystackSubscriptionCode);
  const periodStart = paystackSub.createdAt
    ? new Date(paystackSub.createdAt)
    : new Date();
  const periodEnd = addBillingPeriod(periodStart, company.billingCycle);
  const amount = getPlanAmount(company);

  if (subscription) {
    await subscription.update({
      paystackSubscriptionCode,
      status: 'active',
      plan: company.subscriptionPlan,
      billingCycle: company.billingCycle,
      currency: company.currency,
      amount,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      metadata: {
        ...(subscription.metadata || {}),
        paystackCustomerCode: transaction?.customer?.customer_code,
        recurring: true,
        cancelAtPeriodEnd: false,
      },
    });
  } else {
    subscription = await Subscription.create({
      companyId,
      plan: company.subscriptionPlan,
      billingCycle: company.billingCycle,
      status: 'active',
      currency: company.currency,
      amount,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      paystackSubscriptionCode,
      metadata: {
        paystackCustomerCode: transaction?.customer?.customer_code,
        recurring: true,
        cancelAtPeriodEnd: false,
      },
    });
  }

  if (transaction?.customer?.customer_code) {
    await company.update({
      paystackCustomerId: transaction.customer.customer_code,
    });
  }

  return subscription;
}

/**
 * One-time lifetime license payment (no Paystack recurring plan).
 */
async function fulfillLifetimePayment({
  companyId,
  paystackReference,
  paystackAmount,
  paystackCurrency,
  channel,
  paidAt,
}) {
  const t = await sequelize.transaction();

  try {
    const existingPayment = await Payment.findOne({
      where: { paystackReference },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (existingPayment?.status === 'successful') {
      const company = await Company.findByPk(companyId, { transaction: t });
      await t.commit();
      return {
        alreadyFulfilled: true,
        company,
        payment: existingPayment,
        isLifetime: true,
      };
    }

    const company = await Company.findByPk(companyId, { transaction: t });
    if (!company) {
      throw new Error('Company not found');
    }

    if (!company.lifetimeOfferEnabled && company.billingType !== 'lifetime') {
      throw new Error('Lifetime license is not available for this company');
    }

    const expectedAmount = getLifetimeAmount(company);
    const paidAmount = fromPaystackAmount(paystackAmount, paystackCurrency);

    if (paystackCurrency !== company.currency) {
      throw new Error('Payment currency does not match company billing currency');
    }

    if (Math.abs(paidAmount - Number(expectedAmount)) > 0.01) {
      throw new Error('Payment amount does not match lifetime license price');
    }

    const now = paidAt ? new Date(paidAt) : new Date();
    const perpetualEnd = new Date('2099-12-31T23:59:59.999Z');

    let subscription = await Subscription.findOne({
      where: {
        companyId,
        status: { [Op.in]: ['active', 'past_due'] },
      },
      order: [['createdAt', 'DESC']],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (subscription) {
      await subscription.update(
        {
          plan: company.subscriptionPlan,
          billingCycle: 'yearly',
          currency: company.currency,
          amount: expectedAmount,
          status: 'active',
          currentPeriodStart: now,
          currentPeriodEnd: perpetualEnd,
          paystackSubscriptionCode: null,
          metadata: {
            ...(subscription.metadata || {}),
            lifetime: true,
            recurring: false,
            cancelAtPeriodEnd: false,
          },
        },
        { transaction: t }
      );
    } else {
      subscription = await Subscription.create(
        {
          companyId: company.id,
          plan: company.subscriptionPlan,
          billingCycle: 'yearly',
          status: 'active',
          currency: company.currency,
          amount: expectedAmount,
          currentPeriodStart: now,
          currentPeriodEnd: perpetualEnd,
          metadata: {
            lifetime: true,
            recurring: false,
            cancelAtPeriodEnd: false,
          },
        },
        { transaction: t }
      );
    }

    const paymentPayload = {
      subscriptionId: subscription.id,
      amount: expectedAmount,
      currency: company.currency,
      status: 'successful',
      paymentMethod: 'paystack',
      description: `${company.subscriptionPlan} plan - lifetime license`,
      periodStart: now,
      periodEnd: perpetualEnd,
      paidAt: now,
      metadata: {
        paystackChannel: channel,
        billingType: 'lifetime',
        lifetime: true,
        recurring: false,
      },
    };

    if (existingPayment) {
      await existingPayment.update(paymentPayload, { transaction: t });
    } else {
      await Payment.create(
        {
          companyId: company.id,
          paystackReference,
          ...paymentPayload,
        },
        { transaction: t }
      );
    }

    await company.update(
      {
        billingType: 'lifetime',
        subscriptionStatus: 'active',
        subscriptionStartDate: company.subscriptionStartDate || now,
        subscriptionEndDate: null,
        lifetimePurchasedAt: now,
        lifetimeOfferEnabled: false,
      },
      { transaction: t }
    );

    await t.commit();

    return {
      alreadyFulfilled: false,
      company: await Company.findByPk(companyId),
      subscription,
      payment: existingPayment,
      isLifetime: true,
    };
  } catch (error) {
    await t.rollback();
    throw error;
  }
}

/**
 * Route payment fulfillment based on billing type in pending payment metadata.
 */
async function fulfillPayment({
  companyId,
  paystackReference,
  paystackAmount,
  paystackCurrency,
  channel,
  paidAt,
  transaction,
}) {
  const pendingPayment = await Payment.findOne({
    where: { paystackReference },
  });

  const billingType =
    pendingPayment?.metadata?.billingType ||
    transaction?.metadata?.billing_type;

  if (billingType === 'lifetime') {
    return fulfillLifetimePayment({
      companyId,
      paystackReference,
      paystackAmount,
      paystackCurrency,
      channel,
      paidAt,
    });
  }

  return fulfillSubscriptionPayment({
    companyId,
    paystackReference,
    paystackAmount,
    paystackCurrency,
    channel,
    paidAt,
    transaction,
  });
}

/**
 * First payment or renewal from Paystack charge.success (idempotent).
 */
async function fulfillSubscriptionPayment({
  companyId,
  paystackReference,
  paystackAmount,
  paystackCurrency,
  channel,
  paidAt,
  transaction,
}) {
  const t = await sequelize.transaction();

  try {
    const existingPayment = await Payment.findOne({
      where: { paystackReference },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (existingPayment?.status === 'successful') {
      const company = await Company.findByPk(companyId, { transaction: t });
      await t.commit();
      return {
        alreadyFulfilled: true,
        company,
        payment: existingPayment,
        isRenewal: false,
      };
    }

    const company = await Company.findByPk(companyId, { transaction: t });
    if (!company) {
      throw new Error('Company not found');
    }

    const expectedAmount = getPlanAmount(company);
    const paidAmount = fromPaystackAmount(paystackAmount, paystackCurrency);

    if (paystackCurrency !== company.currency) {
      throw new Error('Payment currency does not match company billing currency');
    }

    if (Math.abs(paidAmount - Number(expectedAmount)) > 0.01) {
      throw new Error('Payment amount does not match selected plan');
    }

    const now = paidAt ? new Date(paidAt) : new Date();
    const periodEnd = addBillingPeriod(now, company.billingCycle);

    let subscription = await Subscription.findOne({
      where: {
        companyId,
        status: { [Op.in]: ['active', 'past_due'] },
      },
      order: [['createdAt', 'DESC']],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    const paystackSubscriptionCode =
      transaction?.subscription?.subscription_code ||
      subscription?.paystackSubscriptionCode ||
      null;

    const isRenewal = !!subscription && subscription.status === 'active';

    if (subscription) {
      await subscription.update(
        {
          plan: company.subscriptionPlan,
          billingCycle: company.billingCycle,
          currency: company.currency,
          amount: expectedAmount,
          status: 'active',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          paystackSubscriptionCode: paystackSubscriptionCode || subscription.paystackSubscriptionCode,
          metadata: {
            ...(subscription.metadata || {}),
            recurring: true,
            cancelAtPeriodEnd: false,
            paystackCustomerCode:
              transaction?.customer?.customer_code ||
              subscription.metadata?.paystackCustomerCode,
          },
        },
        { transaction: t }
      );
    } else {
      subscription = await Subscription.create(
        {
          companyId: company.id,
          plan: company.subscriptionPlan,
          billingCycle: company.billingCycle,
          status: 'active',
          currency: company.currency,
          amount: expectedAmount,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          paystackSubscriptionCode,
          metadata: {
            recurring: true,
            cancelAtPeriodEnd: false,
            paystackCustomerCode: transaction?.customer?.customer_code,
          },
        },
        { transaction: t }
      );
    }

    const paymentPayload = {
      subscriptionId: subscription.id,
      amount: expectedAmount,
      currency: company.currency,
      status: 'successful',
      paymentMethod: 'paystack',
      description: `${company.subscriptionPlan} plan - ${company.billingCycle}${isRenewal ? ' (renewal)' : ''}`,
      periodStart: now,
      periodEnd,
      paidAt: now,
      metadata: {
        paystackChannel: channel,
        isRenewal,
        recurring: true,
      },
    };

    if (existingPayment) {
      await existingPayment.update(paymentPayload, { transaction: t });
    } else {
      await Payment.create(
        {
          companyId: company.id,
          paystackReference,
          ...paymentPayload,
        },
        { transaction: t }
      );
    }

    await company.update(
      {
        subscriptionStatus: 'active',
        subscriptionStartDate: company.subscriptionStartDate || now,
        subscriptionEndDate: periodEnd,
        paystackCustomerId:
          transaction?.customer?.customer_code || company.paystackCustomerId,
      },
      { transaction: t }
    );

    await t.commit();

    if (!paystackSubscriptionCode && transaction) {
      const resolvedCode = await resolvePaystackSubscriptionCode(transaction);
      if (resolvedCode) {
        await linkPaystackSubscription({
          companyId,
          paystackSubscriptionCode: resolvedCode,
          transaction,
        });
      }
    }

    return {
      alreadyFulfilled: false,
      company: await Company.findByPk(companyId),
      subscription,
      payment: existingPayment,
      isRenewal,
    };
  } catch (error) {
    await t.rollback();
    throw error;
  }
}

/**
 * Handle subscription.create webhook from Paystack.
 */
async function handleSubscriptionCreated(paystackSubscription) {
  const companyId = paystackSubscription?.metadata?.company_id;
  if (!companyId) {
    return null;
  }

  return linkPaystackSubscription({
    companyId: parseInt(companyId, 10),
    paystackSubscriptionCode: paystackSubscription.subscription_code,
    transaction: {
      customer: paystackSubscription.customer,
    },
  });
}

/**
 * Cancel recurring billing. User keeps access until period end unless immediate=true.
 */
async function cancelCompanySubscription({
  companyId,
  reason,
  immediate = false,
}) {
  const company = await Company.findByPk(companyId);
  if (!company) {
    throw new Error('Company not found');
  }

  const subscription = await Subscription.findOne({
    where: {
      companyId,
      status: { [Op.in]: ['active', 'past_due'] },
    },
    order: [['createdAt', 'DESC']],
  });

  if (!subscription) {
    throw new Error('No active subscription found');
  }

  if (company.billingType === 'lifetime' || subscription.metadata?.lifetime === true) {
    throw new Error('Lifetime licenses cannot be cancelled online. Contact support.');
  }

  if (subscription.paystackSubscriptionCode) {
    try {
      await disableSubscription(subscription.paystackSubscriptionCode);
    } catch (error) {
      console.error('Paystack disable subscription error:', error.message);
      // Continue local cancellation even if Paystack already disabled
    }
  }

  const now = new Date();
  const cancelAtPeriodEnd = !immediate;

  await subscription.update({
    status: immediate ? 'cancelled' : 'active',
    cancelledAt: now,
    cancelReason: reason || 'Cancelled by company admin',
    metadata: {
      ...(subscription.metadata || {}),
      cancelAtPeriodEnd,
      cancelledByUserAt: now.toISOString(),
    },
  });

  if (immediate) {
    await company.update({
      subscriptionStatus: 'cancelled',
      subscriptionEndDate: now,
    });
  } else {
    await company.update({
      subscriptionStatus: 'active',
      subscriptionEndDate: subscription.currentPeriodEnd,
    });
  }

  return {
    company: await Company.findByPk(companyId),
    subscription: await subscription.reload(),
    accessUntil: immediate ? now : subscription.currentPeriodEnd,
    immediate,
  };
}

/**
 * Mark subscription past due after failed invoice payment.
 */
async function handlePaymentFailed({ companyId, paystackSubscriptionCode }) {
  const subscription = await Subscription.findOne({
    where: {
      companyId,
      paystackSubscriptionCode,
    },
  });

  if (subscription) {
    await subscription.update({ status: 'past_due' });
  }

  const company = await Company.findByPk(companyId);
  if (company) {
    await company.update({ subscriptionStatus: 'past_due' });
  }
}

/**
 * Sync local state when Paystack disables subscription.
 */
async function handleSubscriptionDisabled(paystackSubscriptionCode) {
  const subscription = await Subscription.findOne({
    where: { paystackSubscriptionCode },
  });

  if (!subscription) {
    return null;
  }

  const now = new Date();
  await subscription.update({
    status: 'cancelled',
    cancelledAt: subscription.cancelledAt || now,
    metadata: {
      ...(subscription.metadata || {}),
      cancelAtPeriodEnd: true,
    },
  });

  const company = await Company.findByPk(subscription.companyId);
  if (company && company.subscriptionStatus === 'active') {
    await company.update({
      subscriptionStatus: 'cancelled',
      subscriptionEndDate: subscription.currentPeriodEnd || now,
    });
  }

  return subscription;
}

/**
 * Support-granted lifetime license without Paystack checkout.
 */
async function grantLifetimeLicense({ companyId, plan, reason, grantedBy }) {
  const company = await Company.findByPk(companyId);
  if (!company) {
    throw new Error('Company not found');
  }

  if (company.billingType === 'lifetime' && company.subscriptionStatus === 'active') {
    throw new Error('Company already has an active lifetime license');
  }

  const selectedPlan = plan || company.subscriptionPlan;
  const planLimits = PLAN_LIMITS[selectedPlan];
  if (!planLimits) {
    throw new Error('Invalid plan');
  }

  const now = new Date();
  const perpetualEnd = new Date('2099-12-31T23:59:59.999Z');
  const amount = getLifetimeAmount({ ...company.toJSON(), subscriptionPlan: selectedPlan });

  let subscription = await Subscription.findOne({
    where: {
      companyId,
      status: { [Op.in]: ['active', 'past_due'] },
    },
    order: [['createdAt', 'DESC']],
  });

  if (subscription) {
    await subscription.update({
      plan: selectedPlan,
      billingCycle: 'yearly',
      currency: company.currency,
      amount,
      status: 'active',
      currentPeriodStart: now,
      currentPeriodEnd: perpetualEnd,
      paystackSubscriptionCode: null,
      metadata: {
        ...(subscription.metadata || {}),
        lifetime: true,
        recurring: false,
        grantedBySupport: true,
        grantReason: reason || null,
        grantedBy: grantedBy || null,
      },
    });
  } else {
    subscription = await Subscription.create({
      companyId,
      plan: selectedPlan,
      billingCycle: 'yearly',
      status: 'active',
      currency: company.currency,
      amount,
      currentPeriodStart: now,
      currentPeriodEnd: perpetualEnd,
      metadata: {
        lifetime: true,
        recurring: false,
        grantedBySupport: true,
        grantReason: reason || null,
        grantedBy: grantedBy || null,
      },
    });
  }

  await Payment.create({
    companyId,
    subscriptionId: subscription.id,
    amount,
    currency: company.currency,
    status: 'successful',
    paymentMethod: 'manual',
    description: `${selectedPlan} plan - lifetime license (support grant)`,
    periodStart: now,
    periodEnd: perpetualEnd,
    paidAt: now,
    metadata: {
      billingType: 'lifetime',
      grantedBySupport: true,
      grantReason: reason || null,
      grantedBy: grantedBy || null,
    },
  });

  await company.update({
    subscriptionPlan: selectedPlan,
    billingType: 'lifetime',
    subscriptionStatus: 'active',
    subscriptionStartDate: company.subscriptionStartDate || now,
    subscriptionEndDate: null,
    lifetimePurchasedAt: now,
    lifetimeOfferEnabled: false,
    maxUsers: planLimits.maxUsers || 999999,
    maxDepartments: planLimits.maxDepartments || 999999,
    features: planLimits.features,
    settings: {
      ...(company.settings || {}),
      supportNotes: [
        ...((company.settings || {}).supportNotes || []),
        {
          at: now.toISOString(),
          action: 'grant_lifetime',
          by: grantedBy || 'support',
          reason: reason || null,
          plan: selectedPlan,
        },
      ],
    },
  });

  return {
    company: await Company.findByPk(companyId),
    subscription: await subscription.reload(),
  };
}

module.exports = {
  fulfillSubscriptionPayment,
  fulfillLifetimePayment,
  fulfillPayment,
  grantLifetimeLicense,
  linkPaystackSubscription,
  resolvePaystackSubscriptionCode,
  handleSubscriptionCreated,
  cancelCompanySubscription,
  handlePaymentFailed,
  handleSubscriptionDisabled,
  addBillingPeriod,
};
