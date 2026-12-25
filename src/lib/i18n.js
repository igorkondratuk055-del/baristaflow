import { EN } from './en.js';

// Ключ перекладу це сам український текст. Немає перекладу, то показуємо українською.
export const LANGS = [{ id: 'uk', label: 'Українська', short: 'УК' }, { id: 'en', label: 'English', short: 'EN' }];
let lang = 'uk';
export const getLang = () => lang;
export const setLang = (next) => { lang = LANGS.some((l) => l.id === next) ? next : 'uk'; };
export const t = (text, ...args) => ((lang === 'en' && EN[text]) || text).replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');
// Позначка для текстів у константах, які перекладе t() під час показу.
export const L = (text) => text;
