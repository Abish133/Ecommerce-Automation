/**
 * Notification Service
 * Sends WhatsApp messages to customers for every order status change,
 * payment update, return/exchange, and appointment event.
 * Called from controllers after DB updates.
 */
const { prisma } = require('../config/database');
const WhatsAppService = require('./whatsapp.service');
const logger = require('../config/logger');

// Format currency
const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/**
 * Send a WhatsApp notification to a customer about their order.
 * @param {object} order - Full order with customer and items included
 * @param {string} eventType - 'order_placed'|'order_confirmed'|'order_processing'|
 *                              'order_shipped'|'order_delivered'|'order_cancelled'|
 *                              'order_returned'|'return_approved'|'return_picked'|
 *                              'return_refunded'|'payment_received'|'payment_failed'|
 *                              'exchange_initiated'|'exchange_approved'|'exchange_dispatched'|
 *                              'exchange_completed'|'appointment_confirmed'|
 *                              'appointment_reminder'|'appointment_cancelled'
 */
async function notifyCustomer(order, eventType, extra = {}) {
  try {
    const business = await prisma.business.findUnique({ where: { id: order.businessId } });
    if (!business?.waPhoneNumberId || !business?.waAccessToken) return; // WA not configured

    const wa = new WhatsAppService(business);
    const phone = WhatsAppService.formatPhone(order.customer.phone);
    const name = order.customer.name ? ` ${order.customer.name}` : '';
    const num = order.orderNumber;
    const total = fmt(order.total);

    let message = '';

    switch (eventType) {
      case 'order_placed':
        message = `🎉 *Order Placed Successfully!*\n\nHi${name}! Your order has been received.\n\n📦 Order: *${num}*\n💰 Total: *${total}*\n💳 Payment: ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online'}\n\nWe'll confirm your order shortly!\n\nType *menu* to track your order.`;
        break;

      case 'order_confirmed':
        message = `✅ *Order Confirmed!*\n\nHi${name}! Your order *${num}* has been confirmed.\n\n💰 Total: *${total}*\n🚚 We're preparing it now.\n\nExpected update soon!`;
        break;

      case 'order_processing':
        message = `⚙️ *Order Being Processed!*\n\nHi${name}! Your order *${num}* is now being prepared.\n\n📦 Items are being packed carefully.\nYou'll be notified when it's ready to ship!`;
        break;

      case 'order_shipped':
        message = `🚚 *Your Order is on the Way!*\n\nHi${name}! Order *${num}* has been shipped.\n\n${extra.trackingId ? `🔍 Tracking ID: *${extra.trackingId}*\n` : ''}📅 Expected delivery: ${extra.expectedDate || '2–4 business days'}\n\nPlease keep ${order.paymentMethod === 'cod' ? `*${total}* ready for delivery` : 'your door open'}!`;
        break;

      case 'order_delivered':
        message = `🎉 *Order Delivered!*\n\nHi${name}! Your order *${num}* has been delivered.\n\nThank you for shopping with *${business.name}*! 😊\n\nIf anything is wrong, reply *RETURN* or *EXCHANGE* within 7 days.\n\nWe hope to see you again! Type *menu* to shop more.`;
        break;

      case 'order_cancelled':
        message = `❌ *Order Cancelled*\n\nHi${name}! Your order *${num}* has been cancelled.\n\n${extra.reason ? `📝 Reason: ${extra.reason}\n\n` : ''}${order.paymentMethod !== 'cod' ? `💵 Refund of *${total}* will be processed within 5–7 business days.\n\n` : ''}Sorry for the inconvenience. Type *menu* to place a new order.`;
        break;

      case 'order_returned':
      case 'return_approved':
        message = `🔄 *Return Approved!*\n\nHi${name}! Your return request for order *${num}* has been approved.\n\nOur team will contact you within 24 hours to arrange pickup.\n📅 Expected pickup: ${extra.pickupDate || '2 business days'}\n\nThank you for your patience!`;
        break;

      case 'return_picked':
        message = `📦 *Return Items Picked Up!*\n\nHi${name}! We've successfully picked up the return items for order *${num}*.\n\nRef: ${num}\nStatus: *Under Inspection*\n\nYour refund will be processed once we verify the items. 🕒`;
        break;

      case 'return_refunded':
        message = `💵 *Refund Processed!*\n\nHi${name}! We've processed the refund of *${total}* for your order *${num}*.\n\nIt should reflect in your account within 5–7 business days.\n\nThank you for shopping with us!`;
        break;

      case 'exchange_initiated':
      case 'exchange_approved':
        message = `🔁 *Exchange Approved!*\n\nHi${name}! Your exchange request for order *${num}* has been approved.\n\nOur team will contact you to arrange the exchange. Delivery charges may apply.`;
        break;

      case 'exchange_dispatched':
        message = `🚚 *Exchange Item Dispatched!*\n\nHi${name}! Your replacement item for order *${num}* is on its way!\n\n${extra.trackingId ? `🔍 Tracking ID: *${extra.trackingId}*\n` : ''}Expected delivery: ${extra.expectedDate || '2–3 days'}\n\nPlease keep the original item ready for exchange! 📦`;
        break;

      case 'exchange_completed':
        message = `✅ *Exchange Completed!*\n\nHi${name}! Your exchange for order *${num}* has been successfully completed.\n\nWe hope you love your new item! 😊\n\nType *menu* to shop more.`;
        break;

      case 'payment_received':
        message = `💳 *Payment Received!*\n\nHi${name}! We've received your payment of *${total}* for order *${num}*.\n\nYour order status has been updated. Thank you! 🙏`;
        break;

      case 'payment_failed':
        message = `⚠️ *Payment Failed*\n\nHi${name}! We couldn't process your payment for order *${num}*.\n\nPlease try again or contact us for help. Your order is still reserved for 24 hours.`;
        break;

      case 'appointment_confirmed':
        message = `✅ *Appointment Confirmed!*\n\nHi${name}! Your appointment is booked.\n\n📋 Service: *${extra.service}*\n📅 Date: *${extra.date}*\n${extra.staffName ? `👤 Staff: ${extra.staffName}\n` : ''}💰 Price: *${fmt(extra.price)}*\n\nPlease arrive 5 minutes early. See you soon! 😊`;
        break;

      case 'appointment_reminder':
        message = `⏰ *Appointment Reminder!*\n\nHi${name}! This is a reminder for your appointment *tomorrow*.\n\n📋 Service: *${extra.service}*\n📅 Date: *${extra.date}*\n\nSee you soon at *${business.name}*!`;
        break;

      case 'appointment_cancelled':
        message = `❌ *Appointment Cancelled*\n\nHi${name}! Your appointment for *${extra.service}* on ${extra.date} has been cancelled.\n\n${extra.reason ? `📝 Reason: ${extra.reason}\n\n` : ''}Type *menu* to rebook at your convenience.`;
        break;

      default:
        return;
    }

    const result = await wa.sendText(phone, message);
    if (result.success) {
      // Log as outbound conversation
      await prisma.conversation.create({
        data: {
          businessId: order.businessId,
          customerId: order.customerId,
          direction: 'outbound',
          type: 'text',
          content: message.substring(0, 200),
        },
      }).catch(() => {});
    }
    logger.info(`Notification sent: ${eventType} → ${phone}`);
  } catch (err) {
    logger.error(`Notification error (${eventType}):`, err.message);
  }
}

/**
 * Notify business owner about important events
 */
async function notifyOwner(businessId, message, eventKey = null) {
  try {
    const business = await prisma.business.findUnique({ where: { id: businessId } });
    if (!business?.phone || !business?.waPhoneNumberId || !business?.waAccessToken) return;
    // Respect notification preferences
    if (eventKey) {
      const prefs = business.notificationPrefs || {};
      if (prefs[eventKey] === false) return;
    }
    const wa = new WhatsAppService(business);
    await wa.sendText(WhatsAppService.formatPhone(business.phone), message);
  } catch (err) {
    logger.error('Owner notification error:', err.message);
  }
}

module.exports = { notifyCustomer, notifyOwner };
