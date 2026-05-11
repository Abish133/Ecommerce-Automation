const Groq = require('groq-sdk');
const logger = require('../config/logger');

let groq = null;
function getGroq() {
  if (!groq && process.env.GROQ_API_KEY) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groq;
}

async function generateAIResponse(context, userMessage, businessName) {
  try {
    const client = getGroq();
    if (!client) return null;
    const systemPrompt = `You are a helpful WhatsApp business assistant for "${businessName}".
Be concise, friendly and helpful. Answer in 1-3 short sentences max.
Context: ${context || 'General business assistant'}
Guide customers to type *menu* to use the interactive menu for shopping, booking, or orders.
Never make up information you don't have. For complex queries, tell them to contact support.`;
    const completion = await client.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }],
      max_tokens: 200, temperature: 0.7,
    });
    return completion.choices[0]?.message?.content || null;
  } catch (error) {
    logger.error('Groq AI error:', error.message);
    return null;
  }
}

async function analyzeExcel(data, productTypeName) {
  try {
    const client = getGroq();
    if (!client) return null;
    const sample = JSON.stringify(data.slice(0, 3));
    const completion = await client.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [{ role: 'user', content: `Analyze this Excel data for product type "${productTypeName}".\nSample rows: ${sample}\nHeaders: ${JSON.stringify(Object.keys(data[0] || {}))}\nReturn JSON only: { "mappings": { "name": "col", "price": "col", "stock": "col", "description": "col" }, "extraAttributes": ["col1", "col2"] }\nMap to closest matching column names. Return only valid JSON.` }],
      max_tokens: 300, temperature: 0,
    });
    const text = completion.choices[0]?.message?.content || '{}';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch (error) {
    logger.error('AI excel analysis error:', error.message);
    return null;
  }
}

/**
 * Generate a complete ReactFlow automation flow from a natural language prompt.
 * Returns { name, trigger, nodes, edges } ready to save.
 */
async function generateFlowFromPrompt(prompt, context) {
  try {
    const client = getGroq();
    if (!client) return getFallbackFlow(prompt, context);

    const systemPrompt = `You are an expert WhatsApp business automation designer. Generate a complete automation flow based on the user's description.

Business: "${context.businessName}" (${context.businessType})
Product categories: ${context.productTypes.join(', ') || 'various products'}
Available plan features: ${context.planFeatures.join(', ')}

AVAILABLE NODE TYPES (use only these):
- trigger: Starting point (required, exactly 1)
- message: Send a plain text WhatsApp message
- button_message: Send message with reply buttons (max 3 buttons, each needs id and title)
- list_message: Send interactive list menu (sections with rows, each row needs id, title, description)
- condition: Branch logic (e.g. "If order total > 500", "If payment method = online")
- action: Perform action (e.g. "Tag customer as: vip", "Mark as returning")
- delay: Wait (e.g. "Wait 2 hours", "Wait 1 day")
- end: End the flow (required, at least 1)

AVAILABLE TRIGGERS:
- new_customer: First message from new customer
- keyword_match: When keyword is triggered
- order_placed: When order is placed
- order_delivered: When order delivered
- appointment_booked: When appointment scheduled
- payment_received: When payment confirmed
- inactivity_7days: Customer inactive 7 days
- inactivity_30days: Customer inactive 30 days

VARIABLES you can use in message content:
{customer_name}, {business_name}, {order_total}

Return ONLY valid JSON with this exact structure:
{
  "name": "Flow name (descriptive)",
  "trigger": "trigger_value",
  "nodes": [
    {
      "id": "n1",
      "type": "flowNode",
      "position": {"x": 250, "y": 50},
      "data": {
        "type": "trigger",
        "label": "Node label",
        "content": "Node description"
      }
    }
  ],
  "edges": [
    {
      "id": "e1-2",
      "source": "n1",
      "target": "n2",
      "label": "",
      "markerEnd": {"type": "arrowclosed"},
      "style": {"stroke": "#10b981", "strokeWidth": 1.5}
    }
  ]
}

Rules:
- First node is always trigger (id: n1)
- Last node is always end
- Nodes positioned vertically: y increases by 150 for each row, x=250 for main path, branches at x=100 and x=400
- For condition nodes, edges need labels matching condition outcomes (e.g. "Yes"/"No" or "Online"/"COD")
- button_message data needs: buttons array [{id, title}], optional header and footer strings
- list_message data needs: sections array [{title, rows:[{id, title, description}]}], buttonLabel string
- Make messages realistic, friendly, and specific to the business
- Use WhatsApp formatting: *bold*, _italic_
- Include emojis for friendliness
- Keep messages concise (max 200 chars per message for WhatsApp)`;

    const completion = await client.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Create a WhatsApp automation flow for: ${prompt}` }
      ],
      max_tokens: 2000,
      temperature: 0.3,
    });

    const text = completion.choices[0]?.message?.content || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return getFallbackFlow(prompt, context);

    const result = JSON.parse(jsonMatch[0]);

    // Validate structure
    if (!result.nodes || !result.edges || !result.trigger) return getFallbackFlow(prompt, context);

    // Ensure nodes have proper ReactFlow structure
    result.nodes = result.nodes.map((n, i) => ({
      id: n.id || `n${i + 1}`,
      type: 'flowNode',
      position: n.position || { x: 250, y: 50 + i * 150 },
      data: n.data || { type: 'message', label: 'Node', content: '' },
    }));

    return result;
  } catch (error) {
    logger.error('AI flow generation error:', error.message);
    return getFallbackFlow(prompt, context);
  }
}

/**
 * Fallback flow when AI is unavailable or fails
 */
function getFallbackFlow(prompt, context) {
  const lp = prompt.toLowerCase();
  let trigger = 'new_customer';
  if (lp.includes('order')) trigger = 'order_placed';
  if (lp.includes('deliver')) trigger = 'order_delivered';
  if (lp.includes('appointment') || lp.includes('booking')) trigger = 'appointment_booked';
  if (lp.includes('inactive') || lp.includes('re-engage')) trigger = 'inactivity_7days';

  const triggerLabels = {
    new_customer: '👋 New Customer',
    order_placed: '🛒 Order Placed',
    order_delivered: '✅ Order Delivered',
    appointment_booked: '📅 Appointment Booked',
    inactivity_7days: '😴 Inactive 7 Days',
  };

  return {
    name: prompt.length > 40 ? prompt.substring(0, 40) + '...' : prompt,
    trigger,
    nodes: [
      { id: 'n1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger',  label: triggerLabels[trigger] || 'Trigger', content: `Triggered when: ${trigger.replace(/_/g, ' ')}` } },
      { id: 'n2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message',  label: 'Welcome Message', content: `Hi {customer_name}! Welcome to *${context.businessName}*. How can we help you today?\n\nType *menu* to see our options.` } },
      { id: 'n3', type: 'flowNode', position: { x: 250, y: 350 }, data: { type: 'delay',    label: 'Wait 1 hour', content: 'Wait 1 hour' } },
      { id: 'n4', type: 'flowNode', position: { x: 250, y: 500 }, data: { type: 'message',  label: 'Follow Up', content: `Still looking for something? Reply *menu* to browse our products or type your question and we'll help! 😊` } },
      { id: 'n5', type: 'flowNode', position: { x: 250, y: 650 }, data: { type: 'end',      label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2', markerEnd: { type: 'arrowclosed' }, style: { stroke: '#10b981', strokeWidth: 1.5 } },
      { id: 'e2-3', source: 'n2', target: 'n3', markerEnd: { type: 'arrowclosed' }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
      { id: 'e3-4', source: 'n3', target: 'n4', markerEnd: { type: 'arrowclosed' }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
      { id: 'e4-5', source: 'n4', target: 'n5', markerEnd: { type: 'arrowclosed' }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  };
}

module.exports = { generateAIResponse, analyzeExcel, generateFlowFromPrompt };
