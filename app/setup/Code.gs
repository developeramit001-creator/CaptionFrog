function doPost(e) {
  const reply = (ok) =>
    ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(
      ContentService.MimeType.JSON,
    );
  try {
    const p = PropertiesService.getScriptProperties();
    const d = JSON.parse(e.postData.contents);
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
      const safe = /^[\s]*[=+\-@]/.test(d.feedback)
        ? "'" + d.feedback
        : d.feedback;
      sheet.appendRow([new Date(), d.rating, safe, d.source, d.device]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return reply(true);
  } catch (err) {
    return reply(false);
  }
}
