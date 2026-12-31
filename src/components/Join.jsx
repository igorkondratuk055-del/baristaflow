import { t } from '../lib/i18n.js';
import { Sheet } from './ui.jsx';

export default function Join({ onAuth, onClose }) {
  return (
    <Sheet title={t('Щоб записувати своє, створіть акаунт')} onClose={onClose}>
      <p className="mb-5 text-sm">{t('Замість прикладу відкриється ваш власний календар, і бачити його будете тільки ви та адміністратор.')}</p>
      <div className="space-y-2">
        <button type="button" className="btn btn-primary min-h-12 w-full" onClick={() => onAuth('register')}>{t('Створити акаунт ☕')}</button>
        <button type="button" className="btn btn-quiet w-full" onClick={() => onAuth('login')}>{t('У мене вже є акаунт')}</button>
        <button type="button" className="btn w-full text-dim hover:text-ink" onClick={onClose}>{t('Ще подивлюся')}</button>
      </div>
    </Sheet>
  );
}
