/**
 * Enquiry Template service
 * Sends dynamic, multi-field WhatsApp enquiries to targeted customers and
 * collects their responses as a state-machine conversation.
 *
 * Field types supported: text, textarea, number, radio, dropdown, yes_no, rating (1-5)
 */
const { prisma } = require('../config/database');
const WhatsAppService = require('./whatsapp.service');
const logger = require('../config/logger');
const { resolveTargetCustomers } = require('./targeting.service');

const ENQUIRY_STEP = 'enquiry_field';

function normalizeFields(fields) {
  return (Array.isArray(fields) ? fields : []).map((f, idx) => ({
    id: f.id || `f_${idx}`,
    type: (f.type || 'text').toLowerCase(),
    label: f.label || `Question ${idx + 1}`,
    required: f.required !== false,
    options: Array.isArray(f.options) ? f.options.filter(Boolean) : [],
    placeholder: f.placeholder || '',
  }));
}

async function promptField(wa, phone, field, template) {
  const required = field.required ? '' : ' _(optional — reply *skip*)_';
  const bodyBase = `*${field.label}*${required}`;

  if (field.type === 'yes_no') {
    return wa.sendButtons(phone, bodyBase, [
      { id: 'enq_yes', title: 'Yes' },
      { id: 'enq_no',  title: 'No'  },
    ], template?.name || 'Enquiry');
  }

  if (field.type === 'rating') {
    const rows = [1, 2, 3, 4, 5].map(n => ({
      id: `enq_rate_${n}`,
      title: `${'⭐'.repeat(n)}`,
      description: `${n} out of 5`,
    }));
    return wa.sendList(phone, 'Rate', bodyBase, null, 'Pick Rating', [{ title: 'Rating', rows }]);
  }

  if (field.type === 'radio' || field.type === 'dropdown') {
    const opts = field.options.slice(0, 10);
    if (!opts.length) return wa.sendText(phone, `${bodyBase}\n\n(Please reply with your answer)`);
    if (field.type === 'radio' && opts.length <= 3) {
      return wa.sendButtons(phone, bodyBase, opts.map((o, i) => ({
        id: `enq_opt_${i}`, title: String(o).substring(0, 20),
      })), template?.name || 'Enquiry');
    }
    const rows = opts.map((o, i) => ({
      id: `enq_opt_${i}`,
      title: String(o).substring(0, 24),
    }));
    return wa.sendList(phone, 'Select', bodyBase, null, 'Choose', [{ title: 'Options', rows }]);
  }

  // text, textarea, number — open input
  const hint = field.type === 'number' ? '\n\n_Please reply with a number._'
    : field.placeholder ? `\n\n_${field.placeholder}_` : '';
  return wa.sendText(phone, `${bodyBase}${hint}`);
}

async function startEnquiryForCustomer(wa, business, campaign, template, customer) {
  const fields = normalizeFields(template.fields);
  if (!fields.length) return { success: false, error: 'Template has no fields' };

  // Ensure/recreate response row
  let response = await prisma.enquiryResponse.findUnique({
    where: { campaignId_customerId: { campaignId: campaign.id, customerId: customer.id } },
  });
  if (!response) {
    response = await prisma.enquiryResponse.create({
      data: {
        businessId: business.id,
        campaignId: campaign.id,
        customerId: customer.id,
        answers: {},
        status: 'in_progress',
        currentFieldIdx: 0,
      },
    });
  } else if (response.status === 'completed') {
    return { success: false, error: 'Already completed' };
  } else {
    await prisma.enquiryResponse.update({
      where: { id: response.id },
      data: { status: 'in_progress', currentFieldIdx: 0, answers: {} },
    });
  }

  // Install conversation state
  const prior = customer.conversationState || {};
  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      conversationState: {
        ...prior,
        step: ENQUIRY_STEP,
        enquiry: {
          responseId: response.id,
          campaignId: campaign.id,
          templateId: template.id,
          fieldIdx: 0,
          fields,
        },
      },
    },
  });

  // Intro
  const greeting = customer.name ? `Hi ${customer.name},` : 'Hello,';
  const intro = template.introMessage
    ? `${greeting}\n\n${template.introMessage}`
    : `${greeting}\n\n${business.name} would like your feedback. Please answer a few quick questions 👇`;
  await wa.sendText(customer.phone, intro);

  // First field
  await promptField(wa, customer.phone, fields[0], template);
  return { success: true };
}

async function sendEnquiryCampaign(campaignId) {
  const campaign = await prisma.enquiryCampaign.findUnique({
    where: { id: campaignId },
    include: { template: true, business: true },
  });
  if (!campaign) throw new Error('Campaign not found');
  if (campaign.status === 'sent' || campaign.status === 'sending') {
    throw new Error('Campaign already sent or in progress');
  }
  const business = campaign.business;
  if (!business.waPhoneNumberId || !business.waAccessToken) {
    throw new Error('WhatsApp not configured for this business');
  }

  let targetValue;
  if (campaign.targetType === 'individual') targetValue = campaign.targetCustomerIds;
  else if (campaign.targetType === 'tag') targetValue = campaign.targetTag;
  else if (campaign.targetType === 'segment') targetValue = campaign.targetSegment;

  const targets = await resolveTargetCustomers(business.id, campaign.targetType, targetValue);

  await prisma.enquiryCampaign.update({
    where: { id: campaign.id },
    data: { status: 'sending', totalRecipients: targets.length },
  });

  const wa = new WhatsAppService(business);
  let sent = 0;

  for (const t of targets) {
    try {
      // Re-fetch customer with current state to avoid clobbering
      const customer = await prisma.customer.findUnique({ where: { id: t.id } });
      if (!customer) continue;
      const r = await startEnquiryForCustomer(wa, business, campaign, campaign.template, customer);
      if (r.success) sent++;
    } catch (err) {
      logger.error(`Enquiry send failed for ${t.phone}:`, err.message);
    }
    await new Promise(res => setTimeout(res, 200));
  }

  await prisma.enquiryCampaign.update({
    where: { id: campaign.id },
    data: { status: 'sent', totalSent: sent, sentAt: new Date() },
  });

  return { totalRecipients: targets.length, totalSent: sent };
}

function parseAnswer(field, rawText, interactiveId) {
  if (field.type === 'yes_no') {
    if (interactiveId === 'enq_yes') return { ok: true, value: 'Yes' };
    if (interactiveId === 'enq_no')  return { ok: true, value: 'No'  };
    const t = (rawText || '').toLowerCase().trim();
    if (['y','yes','yeah','yep','sure'].includes(t)) return { ok: true, value: 'Yes' };
    if (['n','no','nope','nah'].includes(t))          return { ok: true, value: 'No' };
    return { ok: false, error: 'Please tap *Yes* or *No*.' };
  }

  if (field.type === 'rating') {
    if (interactiveId?.startsWith('enq_rate_')) {
      return { ok: true, value: Number(interactiveId.split('_').pop()) };
    }
    const n = parseInt((rawText || '').trim(), 10);
    if (n >= 1 && n <= 5) return { ok: true, value: n };
    return { ok: false, error: 'Please pick a rating from 1 to 5.' };
  }

  if (field.type === 'radio' || field.type === 'dropdown') {
    if (interactiveId?.startsWith('enq_opt_')) {
      const idx = parseInt(interactiveId.split('_').pop(), 10);
      if (field.options[idx] != null) return { ok: true, value: field.options[idx] };
    }
    const typed = (rawText || '').trim();
    const match = field.options.find(o => String(o).toLowerCase() === typed.toLowerCase());
    if (match) return { ok: true, value: match };
    return { ok: false, error: `Please choose one of: ${field.options.join(', ')}` };
  }

  if (field.type === 'number') {
    const n = Number((rawText || '').trim());
    if (!Number.isFinite(n)) return { ok: false, error: 'Please reply with a number.' };
    return { ok: true, value: n };
  }

  // text / textarea
  const v = (rawText || '').trim();
  if (!v) return { ok: false, error: 'Please type your answer.' };
  return { ok: true, value: v };
}

/**
 * Handle an inbound message while the customer is in an enquiry flow.
 * Returns true if the message was consumed (flow handled it), false to let
 * normal conversation routing continue.
 */
async function handleEnquiryResponse(wa, business, customer, msg, state) {
  const enq = state.enquiry;
  if (!enq) return false;

  const fields = Array.isArray(enq.fields) ? enq.fields : [];
  const idx = enq.fieldIdx || 0;
  const field = fields[idx];
  if (!field) {
    // Malformed state — exit gracefully
    await prisma.customer.update({ where: { id: customer.id }, data: { conversationState: {} } });
    return false;
  }

  const rawText = msg.text?.body || '';
  let interactiveId = null;
  if (msg.type === 'interactive') {
    if (msg.interactive?.type === 'button_reply') interactiveId = msg.interactive.button_reply?.id;
    else if (msg.interactive?.type === 'list_reply') interactiveId = msg.interactive.list_reply?.id;
  }
  const lower = rawText.trim().toLowerCase();

  // Allow opt-out
  if (['cancel enquiry', 'exit enquiry', 'stop enquiry', 'cancel', 'stop', 'exit', 'menu'].includes(lower)) {
    await prisma.enquiryResponse.update({
      where: { id: enq.responseId },
      data: { status: 'cancelled' },
    }).catch(() => {});
    await prisma.customer.update({ where: { id: customer.id }, data: { conversationState: {} } });
    await wa.sendText(customer.phone, 'Okay, enquiry cancelled. Type *menu* for our main menu.');
    return true;
  }

  // Skip optional
  let answer;
  if (!field.required && lower === 'skip') {
    answer = null;
  } else {
    const parsed = parseAnswer(field, rawText, interactiveId);
    if (!parsed.ok) {
      await wa.sendText(customer.phone, parsed.error);
      await promptField(wa, customer.phone, field, { name: '' });
      return true;
    }
    answer = parsed.value;
  }

  // Persist answer
  const existing = await prisma.enquiryResponse.findUnique({ where: { id: enq.responseId } });
  const mergedAnswers = { ...(existing?.answers || {}), [field.id]: answer };
  const nextIdx = idx + 1;
  const isLast = nextIdx >= fields.length;

  if (isLast) {
    await prisma.enquiryResponse.update({
      where: { id: enq.responseId },
      data: { answers: mergedAnswers, status: 'completed', currentFieldIdx: fields.length, completedAt: new Date() },
    });
    await prisma.enquiryCampaign.update({
      where: { id: enq.campaignId },
      data: { totalResponses: { increment: 1 }, totalCompleted: { increment: 1 } },
    }).catch(() => {});
    // Clear enquiry state but preserve cart if any
    const preserved = state.cart?.length ? { cart: state.cart, coupon: state.coupon || null } : {};
    await prisma.customer.update({ where: { id: customer.id }, data: { conversationState: preserved } });

    const tpl = await prisma.enquiryTemplate.findUnique({ where: { id: enq.templateId } });
    const thanks = tpl?.endMessage || `🙏 Thank you for your response! We really appreciate your feedback.`;
    await wa.sendText(customer.phone, thanks);
    return true;
  }

  await prisma.enquiryResponse.update({
    where: { id: enq.responseId },
    data: { answers: mergedAnswers, currentFieldIdx: nextIdx },
  });
  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      conversationState: {
        ...state,
        step: ENQUIRY_STEP,
        enquiry: { ...enq, fieldIdx: nextIdx },
      },
    },
  });
  // Also increment totalResponses once on first answer
  if (idx === 0) {
    await prisma.enquiryCampaign.update({
      where: { id: enq.campaignId },
      data: { totalResponses: { increment: 1 } },
    }).catch(() => {});
  }

  await promptField(wa, customer.phone, fields[nextIdx], null);
  return true;
}

module.exports = {
  ENQUIRY_STEP,
  sendEnquiryCampaign,
  handleEnquiryResponse,
  startEnquiryForCustomer,
  normalizeFields,
};
