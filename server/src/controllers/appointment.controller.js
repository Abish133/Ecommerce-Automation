const { prisma } = require('../config/database');
const WhatsAppService = require('../services/whatsapp.service');
const { notifyCustomer } = require('../services/notification.service');
const { triggerEvent } = require('../services/flow.service');

const getAppointments = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, date } = req.query;
    const where = { businessId: req.businessId };
    if (status) where.status = status;
    if (date) { const d = new Date(date); where.date = { gte: d, lt: new Date(d.getTime() + 86400000) }; }
    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({ where, include: { customer: true }, orderBy: { date: 'asc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.appointment.count({ where })
    ]);
    res.json({ appointments, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

const createAppointment = async (req, res, next) => {
  try {
    const { customerId, service, staffName, date, duration, notes, price } = req.body;
    const apt = await prisma.appointment.create({
      data: { businessId: req.businessId, customerId, service, staffName, date: new Date(date), duration: Number(duration || 60), notes, price: Number(price || 0), status: 'scheduled' },
      include: { customer: true }
    });
    res.status(201).json(apt);
    // Send WhatsApp confirmation + trigger flow
    setImmediate(async () => {
      const business = await prisma.business.findUnique({ where: { id: req.businessId } });
      const fakeOrder = { businessId: req.businessId, customerId, customer: apt.customer, orderNumber: `APT-${apt.id.slice(0, 8)}`, total: price || 0, paymentMethod: 'cod', subtotal: price || 0, discount: 0, tax: 0, deliveryCharge: 0 };
      await notifyCustomer(fakeOrder, 'appointment_confirmed', {
        service,
        date: new Date(date).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        staffName,
        price,
      });
      await triggerEvent(req.businessId, customerId, 'appointment_booked', { service, price });
    });
  } catch (e) { next(e); }
};

const updateAppointment = async (req, res, next) => {
  try {
    const prev = await prisma.appointment.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    const apt = await prisma.appointment.update({
      where: { id: req.params.id, businessId: req.businessId },
      data: req.body,
      include: { customer: true }
    });
    res.json(apt);
    // Notify on status change
    if (req.body.status && req.body.status !== prev?.status) {
      setImmediate(async () => {
        const fakeOrder = { businessId: req.businessId, customerId: apt.customerId, customer: apt.customer, orderNumber: `APT-${apt.id.slice(0, 8)}`, total: apt.price || 0, paymentMethod: 'cod', subtotal: apt.price || 0, discount: 0, tax: 0, deliveryCharge: 0 };
        if (req.body.status === 'cancelled') {
          await notifyCustomer(fakeOrder, 'appointment_cancelled', {
            service: apt.service,
            date: new Date(apt.date).toLocaleDateString('en-IN'),
            reason: req.body.notes || '',
          });
        }
      });
    }
  } catch (e) { next(e); }
};

const deleteAppointment = async (req, res, next) => {
  try {
    await prisma.appointment.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Appointment deleted' });
  } catch (e) { next(e); }
};

module.exports = { getAppointments, createAppointment, updateAppointment, deleteAppointment };
