import { Play } from 'lucide-react';
import { getLang, t } from '../lib/i18n.js';

// Гра зібрана окремо й лежить у public/game. Код гри: проєкт baristaflow-3d, команда npm run build:app.
export default function Game() {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-line bg-surface p-6 text-center">
      <img src="/game/icon.svg" alt="" width="88" height="88" />
      <h1 className="text-xl font-bold">{t('Зміна баристи у 3D')}</h1>
      <p className="text-dim">{t('Варіть каву, виконуйте замовлення й гладьте кота, поки цілі нерви. Усередині 38 приколів.')}</p>
      <a href="/game/index.html" className="btn btn-primary w-full"><Play className="size-5 fill-current" /> {t('Грати')}</a>
      <p className="text-sm text-dim">{t('Гра відкриється на весь екран. Для неї потрібен інтернет.')} {getLang() !== 'uk' && t('Гра українською мовою.')}</p>
    </section>
  );
}
