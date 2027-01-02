// Japanese for ja, Traditional Chinese for zh-TW, and English for everything else.
export function languageFor(locale) {
  try {
    const { language, script, region } = new Intl.Locale(locale).maximize();
    if (language === 'ja') return 'ja';
    // Phones may say zh-Hant-TW, or only zh-Hant.
    if (language === 'zh' && script === 'Hant' && region === 'TW') return 'zh-TW';
  } catch {
    // Missing or malformed
  }
  return 'en';
}

// Fills in the page. page: the text for each data-text and data-label, and the title.
export function translatePage(root, language, page) {
  root.documentElement.lang = language;
  root.title = page.title;
  for (const node of root.querySelectorAll('[data-text]')) node.textContent = page[node.dataset.text];
  for (const node of root.querySelectorAll('[data-label]')) node.setAttribute('aria-label', page[node.dataset.label]);
}
