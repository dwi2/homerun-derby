import { languageFor, translatePage } from '@baseball/shared/ui/language.js';
import { TEXT } from './text.js';

const language = languageFor(navigator.language);
translatePage(document, language, TEXT[language]);
