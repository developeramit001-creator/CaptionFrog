function doPost(e) {
  const reply = (ok) =>
    ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(
      ContentService.MimeType.JSON,
    );
  try {
    const p = PropertiesService.getScriptProperties();
    const d = JSON.parse(e.postData.contents);
    const name = d.name === undefined ? '' : d.name;
    const contact = d.contact === undefined ? '' : d.contact;
    const email = d.email === undefined ? '' : d.email;
    if (typeof name !== 'string' || name.length > 100 || typeof contact !== 'string' || contact.length > 40 || typeof email !== 'string' || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return reply(false);
    const secret = p.getProperty('FEEDBACK_SECRET');
    if (
      !secret ||
      d.secret !== secret ||
      !Number.isInteger(d.rating) ||
      d.rating < 1 ||
      d.rating > 5 ||
      typeof d.feedback !== 'string' ||
      d.feedback.length > 2000 ||
      !['home', 'editor', 'export'].includes(d.source) ||
      !['mobile', 'tablet', 'desktop'].includes(d.device)
    )
      return reply(false);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const book = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
      const sheet =
        book.getSheetByName('Feedback') || book.insertSheet('Feedback');
      if (!sheet.getLastRow())
        sheet.appendRow([
          'Timestamp',
          'Rating',
          'Feedback',
          'Source',
          'Device',
        ]);
      sheet.getRange(1, 6, 1, 3).setValues([['Name', 'Contact', 'Email']]);
      const safe = value => "'" + value;
      sheet.appendRow([new Date(), d.rating, safe(d.feedback), d.source, d.device, safe(name), safe(contact), safe(email)]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return reply(true);
  } catch (err) {
    return reply(false);
  }
}
