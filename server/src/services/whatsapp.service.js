const axios = require('axios');
const logger = require('../config/logger');
const fs = require('fs');
const path = require('path');

class WhatsAppService {
  constructor(business) {
    this.phoneNumberId = business.waPhoneNumberId;
    this.accessToken = business.waAccessToken;
    this.apiUrl = `${process.env.WHATSAPP_API_URL}/${this.phoneNumberId}/messages`;
  }

  _headers() {
    return { Authorization: `Bearer ${this.accessToken}` };
  }

  _isConfigured() {
    if (!this.phoneNumberId || !this.accessToken) {
      logger.warn('WhatsApp not configured for this business');
      return false;
    }
    return true;
  }

  async sendText(to, message) {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const res = await axios.post(this.apiUrl, {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: message, preview_url: false },
      }, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendText error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  // Send interactive list message (up to 10 rows grouped in sections)
  // sections = [{ title: 'Category', rows: [{ id: 'unique_id', title: 'Item', description: 'desc' }] }]
  async sendList(to, headerText, bodyText, footerText, buttonLabel, sections) {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const payload = {
        messaging_product: 'whatsapp',
        to,
        type: 'interactive',
        interactive: {
          type: 'list',
          body: { text: bodyText },
          action: { button: buttonLabel || 'View Options', sections },
        },
      };
      if (headerText) payload.interactive.header = { type: 'text', text: headerText };
      if (footerText) payload.interactive.footer = { text: footerText };
      const res = await axios.post(this.apiUrl, payload, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      const metaErr = error.response?.data?.error;
      logger.error('WhatsApp sendList error:', metaErr ? JSON.stringify(metaErr) : error.message);
      logger.error('sendList payload (first 500):', JSON.stringify(payload).slice(0, 500));
      return { success: false, error: metaErr?.message || error.message };
    }
  }

  // Send interactive button message (up to 3 buttons)
  // buttons = [{ id: 'btn_id', title: 'Button Text' }]
  async sendButtons(to, bodyText, buttons, headerText, footerText) {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const payload = {
        messaging_product: 'whatsapp',
        to,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: bodyText },
          action: {
            buttons: buttons.slice(0, 3).map(b => ({
              type: 'reply',
              reply: { id: b.id, title: b.title.substring(0, 20) },
            })),
          },
        },
      };
      if (headerText) payload.interactive.header = { type: 'text', text: headerText };
      if (footerText) payload.interactive.footer = { text: footerText };
      const res = await axios.post(this.apiUrl, payload, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendButtons error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  async sendImage(to, imageUrl, caption) {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const res = await axios.post(this.apiUrl, {
        messaging_product: 'whatsapp',
        to,
        type: 'image',
        image: { link: imageUrl, caption: caption || '' },
      }, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendImage error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  async sendDocument(to, documentUrl, filename, caption) {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const res = await axios.post(this.apiUrl, {
        messaging_product: 'whatsapp',
        to,
        type: 'document',
        document: { link: documentUrl, filename, caption },
      }, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendDocument error:', error.message);
      return { success: false, error: error.message };
    }
  }

  async sendTemplate(to, templateName, components = [], languageCode = 'en') {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const res = await axios.post(this.apiUrl, {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: { name: templateName, language: { code: languageCode }, components },
      }, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendTemplate error:', error.message);
      return { success: false, error: error.message };
    }
  }

  async sendCatalogMessage(to, bodyText = 'Check out our products!') {
    try {
      if (!this._isConfigured()) return { success: false, error: 'WhatsApp not configured' };
      const res = await axios.post(this.apiUrl, {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'interactive',
        interactive: {
          type: 'catalog_message',
          body: { text: bodyText },
          action: { name: 'catalog_message' },
        },
      }, { headers: this._headers() });
      return { success: true, messageId: res.data.messages?.[0]?.id };
    } catch (error) {
      logger.error('WhatsApp sendCatalog error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Mark message as read
  async markAsRead(messageId) {
    try {
      if (!this._isConfigured()) return;
      await axios.post(this.apiUrl.replace('/messages', '/messages'), {
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      }, { headers: this._headers() });
    } catch { /* non-fatal */ }
  }

  async downloadMedia(mediaId, folder = 'uploads') {
    try {
      if (!this._isConfigured()) return null;
      // 1. Get media URL
      const mediaRes = await axios.get(`${process.env.WHATSAPP_API_URL}/${mediaId}`, { headers: this._headers() });
      const { url, mime_type } = mediaRes.data;
      if (!url) return null;

      // 2. Download media
      const response = await axios.get(url, { headers: this._headers(), responseType: 'arraybuffer' });
      
      // 3. Save to disk
      const ext = mime_type.split('/')[1] || 'jpg';
      const filename = `${mediaId}.${ext}`;
      const dir = path.join(__dirname, '../uploads', folder);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      
      const filePath = path.join(dir, filename);
      fs.writeFileSync(filePath, response.data);
      
      return `/uploads/${folder}/${filename}`;
    } catch (err) {
      logger.error('WhatsApp direct media download failed:', err.message);
      return null;
    }
  }

  static formatPhone(phone) {
    if (!phone) return '';
    return phone.replace(/\D/g, '').replace(/^0/, '91');
  }
}

module.exports = WhatsAppService;
