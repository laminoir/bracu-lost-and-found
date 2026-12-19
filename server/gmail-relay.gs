// Google Apps Script that sends the website's emails from your own Gmail.
// Setup is described in the README. The secret is stored in Script Properties
// (name: SECRET), never in this file.
function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || data.secret !== secret) return reply(false);
  // Only BRACU addresses, so this cannot be used to mail anyone else.
  if (!/^[^\s@,;]+@(g\.)?bracu\.ac\.bd$/i.test(data.to)) return reply(false);
  MailApp.sendEmail(data.to, data.subject, data.text, { name: 'BRACU Lost & Found' });
  return reply(true);
}

function reply(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
