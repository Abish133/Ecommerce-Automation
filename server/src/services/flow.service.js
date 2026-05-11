const { prisma } = require('../config/database');
const WhatsAppService = require('./whatsapp.service');
const logger = require('../config/logger');

function getNextNodes(edges, currentNodeId, conditionLabel = null) {
  let outboundEdges = edges.filter(e => e.source === currentNodeId);
  if (conditionLabel) {
    const matched = outboundEdges.find(e => e.label && e.label.toLowerCase() === conditionLabel.toLowerCase());
    if (matched) return [matched.target];
  }
  return outboundEdges.map(e => e.target);
}

/**
 * Evaluate a condition node against the execution state.
 * Supports structured conditions: "field operator value"
 */
function evaluateCondition(logic, state) {
  if (!logic) return null;
  const l = logic.toLowerCase();

  // Payment method check
  if (l.includes('payment') && l.includes('online')) return state.paymentMethod === 'online' ? 'Online' : 'COD';
  if (l.includes('payment') && l.includes('cod')) return state.paymentMethod === 'cod' ? 'COD' : 'Online';

  // New customer check
  if (l.includes('new customer') || l.includes('is new')) return state.isNew ? 'Yes' : 'No';

  // Order total checks
  if (l.includes('order_total') || l.includes('total')) {
    const match = l.match(/[><=]+\s*([\d]+)/);
    if (match) {
      const threshold = Number(match[1]);
      const total = Number(state.order_total || 0);
      if (l.includes('>=')) return total >= threshold ? 'Yes' : 'No';
      if (l.includes('>')) return total > threshold ? 'Yes' : 'No';
      if (l.includes('<=')) return total <= threshold ? 'Yes' : 'No';
      if (l.includes('<')) return total < threshold ? 'Yes' : 'No';
    }
  }

  return null; // No match — follow first edge
}

async function processFlowNode(business, customer, flow, execution, nodes, edges) {
  try {
    let currentNodeId = execution.currentNodeId;
    let keepRunning = true;
    const wa = new WhatsAppService(business);
    let updatedExecution = execution;

    while (keepRunning) {
      const node = nodes.find(n => n.id === currentNodeId);
      if (!node) { keepRunning = false; break; }

      const type = node.data?.type;
      let nextConditionLabel = null;

      logger.info(`Flow ${flow.id} Node ${node.id} (${type}) for ${customer.phone}`);

      if (type === 'message') {
        let content = node.data?.content || '';
        content = content.replace(/{customer_name}/g, customer.name || 'there');
        content = content.replace(/{order_total}/g, updatedExecution.state?.order_total || '');
        content = content.replace(/{business_name}/g, business.name || '');
        await wa.sendText(WhatsAppService.formatPhone(customer.phone), content);

      } else if (type === 'button_message') {
        // Interactive button node
        const content = node.data?.content || '';
        const buttons = node.data?.buttons || [];
        if (buttons.length > 0) {
          await wa.sendButtons(WhatsAppService.formatPhone(customer.phone), content, buttons, node.data?.header);
        } else {
          await wa.sendText(WhatsAppService.formatPhone(customer.phone), content);
        }

      } else if (type === 'list_message') {
        // Interactive list node
        const content = node.data?.content || '';
        const sections = node.data?.sections || [];
        if (sections.length > 0) {
          await wa.sendList(
            WhatsAppService.formatPhone(customer.phone),
            node.data?.header || '',
            content,
            node.data?.footer || '',
            node.data?.buttonLabel || 'View Options',
            sections
          );
        } else {
          await wa.sendText(WhatsAppService.formatPhone(customer.phone), content);
        }

      } else if (type === 'condition') {
        nextConditionLabel = evaluateCondition(node.data?.content || '', updatedExecution.state || {});

      } else if (type === 'action') {
        const actionText = (node.data?.content || '').toLowerCase();
        if (actionText.includes('tag')) {
          const tagMatch = node.data?.content?.match(/tag[:\s]+([^\n]+)/i);
          const tagValue = tagMatch ? tagMatch[1].trim() : 'auto_tagged';
          const tags = [...new Set([...(customer.tags || []), tagValue])];
          await prisma.customer.update({ where: { id: customer.id }, data: { tags } });
        }
        if (actionText.includes('mark as returning')) {
          await prisma.customer.update({ where: { id: customer.id }, data: { isNew: false } });
        }

      } else if (type === 'delay') {
        const delayContent = (node.data?.content || '').toLowerCase();
        let ms = 0;
        const dayMatch = delayContent.match(/(\d+)\s*day/);
        const hourMatch = delayContent.match(/(\d+)\s*hour/);
        const minMatch = delayContent.match(/(\d+)\s*minute/);
        if (dayMatch) ms += parseInt(dayMatch[1]) * 86400000;
        if (hourMatch) ms += parseInt(hourMatch[1]) * 3600000;
        if (minMatch) ms += parseInt(minMatch[1]) * 60000;

        if (ms > 0) {
          const resumeAt = new Date(Date.now() + ms);
          updatedExecution = await prisma.flowExecution.update({
            where: { id: execution.id },
            data: { status: 'paused', resumeAt, currentNodeId },
          });
          keepRunning = false;
          break;
        }

      } else if (type === 'end') {
        updatedExecution = await prisma.flowExecution.update({
          where: { id: execution.id },
          data: { status: 'completed', currentNodeId },
        });
        keepRunning = false;
        break;
      }

      const nextIds = getNextNodes(edges, currentNodeId, nextConditionLabel);
      if (nextIds.length > 0) {
        currentNodeId = nextIds[0];
      } else {
        updatedExecution = await prisma.flowExecution.update({
          where: { id: execution.id },
          data: { status: 'completed', currentNodeId },
        });
        keepRunning = false;
      }
    }

    if (updatedExecution.status === 'active' && !keepRunning) {
      await prisma.flowExecution.update({
        where: { id: execution.id },
        data: { status: 'completed', currentNodeId },
      });
    }
  } catch (error) {
    logger.error('Flow execution error:', error.message);
    await prisma.flowExecution.update({ where: { id: execution.id }, data: { status: 'failed' } });
  }
}

async function triggerEvent(businessId, customerId, eventType, contextState = {}) {
  try {
    const business = await prisma.business.findUnique({ where: { id: businessId }, include: { plan: true } });
    const hasFlowFeature = business?.plan?.features?.includes('flows');
    if (!business || !hasFlowFeature) return;

    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) return;

    const matchingFlows = await prisma.flow.findMany({
      where: { businessId, trigger: eventType, isActive: true },
    });

    for (const flow of matchingFlows) {
      const nodes = Array.isArray(flow.nodes) ? flow.nodes : [];
      const edges = Array.isArray(flow.edges) ? flow.edges : [];
      const triggerNode = nodes.find(n => n.data?.type === 'trigger');
      if (!triggerNode) continue;
      const nextNodeIds = getNextNodes(edges, triggerNode.id);
      if (nextNodeIds.length === 0) continue;

      const execution = await prisma.flowExecution.create({
        data: {
          businessId,
          flowId: flow.id,
          customerId,
          currentNodeId: nextNodeIds[0],
          status: 'active',
          state: contextState,
        },
      });

      processFlowNode(business, customer, flow, execution, nodes, edges);
    }
  } catch (error) {
    logger.error('Trigger event error:', error.message);
  }
}

async function resumePendingFlows() {
  try {
    const now = new Date();
    const pendingExecutions = await prisma.flowExecution.findMany({
      where: { status: 'paused', resumeAt: { lte: now } },
      include: { business: true, customer: true, flow: true },
    });

    for (const exec of pendingExecutions) {
      logger.info(`Resuming flow ${exec.flowId} for ${exec.customer.phone}`);
      const activeExec = await prisma.flowExecution.update({
        where: { id: exec.id },
        data: { status: 'active', resumeAt: null },
      });

      const nodes = Array.isArray(exec.flow.nodes) ? exec.flow.nodes : [];
      const edges = Array.isArray(exec.flow.edges) ? exec.flow.edges : [];
      const nextIds = getNextNodes(edges, activeExec.currentNodeId);

      if (nextIds.length > 0) {
        activeExec.currentNodeId = nextIds[0];
        await processFlowNode(exec.business, exec.customer, exec.flow, activeExec, nodes, edges);
      } else {
        await prisma.flowExecution.update({ where: { id: activeExec.id }, data: { status: 'completed' } });
      }
    }
  } catch (error) {
    logger.error('Error resuming flows:', error.message);
  }
}

module.exports = { triggerEvent, resumePendingFlows };
