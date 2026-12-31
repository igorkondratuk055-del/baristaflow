import { useEffect, useMemo, useState } from 'react';
import { documentId, getDoc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Ban, Download, LogOut, Mail, Phone, RefreshCw, Search, Shield, TrendingUp, Unlock, Users, Wallet } from 'lucide-react';
import { paths, registrySince } from '../firebase.js';
import { makeActions, useUserData } from '../useUserData.js';
import { dayLabel, monthLabel, monthOf, monthRange, shiftsWord, toKey } from '../lib/dates.js';
import { currencyOf, setCurrency } from '../lib/currency.js';
import { getLang, L, t } from '../lib/i18n.js';
import { DEFAULT_TERMS, settle, summarizeMonth, termsAt, toCsv, price } from '../lib/payroll.js';
import { termsText } from '../lib/assistant.js';
import Calendar from '../components/Calendar.jsx';
import DayModal from '../components/DayModal.jsx';
import FeedbackList from '../components/FeedbackList.jsx';
import Payouts from '../components/Payouts.jsx';
import Signups from '../components/Signups.jsx';
import { PayTermsForm } from '../components/TermsForm.jsx';
import { downloadCsv, Empty, MonthNav, Row, Sheet, StatCard, useToast } from '../components/ui.jsx';

const FILTERS = [{ id: 'all', label: L('Усі') }, { id: 'active', label: L('Активні') }, { id: 'blocked', label: L('Блок') }, { id: 'due', label: L('Не виплачено') }];
const SORTS = [{ id: 'earned', label: L('За ЗП') }, { id: 'revenue', label: L('За касою') }, { id: 'shifts', label: L('За змінами') }, { id: 'left', label: L('За залишком') }, { id: 'name', label: L("За ім'ям") }, { id: 'joined', label: L('Спершу нові') }];

const seen = (iso) => {
  const d = new Date(iso);
  return iso && !Number.isNaN(d.getTime()) ? dayLabel(toKey(d)) : t('невідомо');
};

// Суми рахуються із самих змін за обраний місяць, а не з підсумків, які надсилає пристрій баристи.
async function loadMonth(uid, month, today) {
  const [from, to] = monthRange(month);
  const [settingsDoc, shiftDocs, payoutDocs] = await Promise.all([
    getDoc(paths.settings(uid)),
    getDocs(query(paths.shifts(uid), where(documentId(), '>=', from), where(documentId(), '<=', to))),
    getDocs(query(paths.payouts(uid), where('month', '==', month))),
  ]);
  if (!settingsDoc.exists()) return { empty: true };
  const settings = { ...DEFAULT_TERMS, ...settingsDoc.data() };
  const sum = summarizeMonth(month, settings, Object.fromEntries(shiftDocs.docs.map((d) => [d.id, d.data()])), today);
  return { sum, currency: currencyOf(settings.currency).id, money: settle(sum.earned, payoutDocs.docs.map((d) => d.data()), month) };
}

function Person({ person, joined, self, month: initialMonth, today, onToggleBlock, onClose }) {
  const toast = useToast();
  const data = useUserData(person.uid);
  setCurrency(data.settings.currency);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState(null);
  const [editTerms, setEditTerms] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const actions = useMemo(() => makeActions(person.uid, 'admin', (m) => toast(m, 'error')), [person.uid, toast]);
  const sum = summarizeMonth(month, data.settings, data.shifts, today);
  const money = settle(sum.earned, data.payouts, month);

  return (
    <Sheet wide title={person.userName || t('Без імені')} subtitle={[person.coffeeShopName, person.age && t('{0} р.', person.age), joined && t('з нами з {0}', seen(joined)), t('останній вхід: {0}', seen(person.lastActive))].filter(Boolean).join(', ')} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        {person.phone && <a className="btn btn-quiet" href={`tel:${person.phone.replace(/[^\d+]/g, '')}`}><Phone className="size-4" /> {person.phone}</a>}
        {person.email && <a className="btn btn-quiet min-w-0" href={`mailto:${encodeURIComponent(person.email)}`}><Mail className="size-4 shrink-0" /> <span className="truncate">{person.email}</span></a>}
      </div>
      {data.status === 'loading' && <Empty>{t('Завантажую записи…')}</Empty>}
      {data.status === 'missing' && <Empty>{t('Ця людина ще не заповнила профіль, тому рахувати нічого.')}</Empty>}
      {data.status === 'denied' && <Empty>{t('База не дала доступу до записів. Перевірте правила Firestore.')}</Empty>}
      {data.status === 'ready' && (
        <div className="space-y-5">
          <MonthNav month={month} onChange={setMonth} />
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Row label={shiftsWord(sum.worked.length)} value={t('каса {0}', price(sum.revenue))} />
              <Row label={t('Ставка')} value={price(sum.base)} />
              <Row label={t('Бонус від каси')} value={`+${price(sum.bonus)}`} tone="text-good" />
              <Row strong label={t('Зароблено')} value={price(sum.earned)} />
              {sum.missing.length > 0 && <p className="text-sm text-warn">{t('Каса не записана: {0}', shiftsWord(sum.missing.length))}</p>}
            </div>
            <Payouts month={month} monthName={monthLabel(month)} today={today} settlement={money} actions={actions} />
          </div>
          <div>
            <p className="mb-2 text-sm text-dim">{t('Натисніть на день, щоб виправити запис.')}</p>
            <Calendar month={month} settings={data.settings} shifts={data.shifts} today={today} onPick={setDay} />
          </div>
          <div className="rounded-xl bg-sunken p-4">
            <p className="mb-3 text-sm">{termsText(termsAt(data.settings, today))}</p>
            <button type="button" className="btn btn-quiet" onClick={() => setEditTerms(true)}>{t('Змінити умови оплати')}</button>
          </div>
        </div>
      )}
      <div className={`mt-5 border-t border-line pt-4 ${self ? 'hidden' : ''}`}>
        {person.blocked ? (
          <button type="button" className="btn btn-quiet w-full" onClick={() => onToggleBlock(person)}><Unlock className="size-4" /> {t('Розблокувати акаунт')}</button>
        ) : (
          <>
            <button type="button" className="btn btn-danger w-full" onClick={() => (confirmBlock ? onToggleBlock(person) : setConfirmBlock(true))}><Ban className="size-4" /> {confirmBlock ? t('Точно заблокувати?') : t('Заблокувати акаунт')}</button>
            {confirmBlock && <p className="mt-2 text-sm text-dim">{t('Людина втратить доступ до застосунку, записи залишаться. Блокування можна зняти.')}</p>}
          </>
        )}
      </div>
      {day && <DayModal day={day} settings={data.settings} shifts={data.shifts} onClose={() => setDay(null)} onSave={(k, s) => { actions.saveShift(k, s); toast(t('Запис змінено')); }} onReset={(k) => { actions.resetShift(k); toast(t('Запис стерто')); }} />}
      {editTerms && (
        <Sheet title={t('Умови оплати')} subtitle={person.userName} onClose={() => setEditTerms(false)}>
          <PayTermsForm settings={data.settings} today={today} onSave={(patch) => { actions.saveSettings(patch); setEditTerms(false); toast(t('Умови оплати збережено')); }} />
        </Sheet>
      )}
    </Sheet>
  );
}

export default function Admin({ user, today, onExit }) {
  const toast = useToast();
  const [month, setMonth] = useState(monthOf(today));
  const [people, setPeople] = useState(null);
  const [error, setError] = useState('');
  const [figures, setFigures] = useState({});
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('earned');
  const [sure, setSure] = useState(null); // uid, чиє блокування чекає підтвердження
  const [openUid, setOpenUid] = useState(null);

  useEffect(() => onSnapshot(
    paths.registryAll(),
    (snap) => { setPeople(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))); setError(''); },
    () => setError(t('База не віддала список. Натисніть «Назад» і введіть пароль ще раз: він діє 4 години.'))
  ), []);

  const count = people?.length;
  const [joined, setJoined] = useState(null);
  useEffect(() => {
    if (count === undefined) return undefined;
    let live = true;
    registrySince(user).then((map) => live && setJoined(map), () => live && setJoined(false));
    return () => { live = false; };
  }, [user, count]);

  const ids = (people || []).map((p) => p.uid).sort().join(',');
  useEffect(() => {
    if (!ids) return undefined;
    let live = true;
    setFigures({});
    const queue = ids.split(',');
    const worker = async () => {
      for (let uid = queue.shift(); uid && live; uid = queue.shift()) {
        const result = await loadMonth(uid, month, today).catch(() => ({ failed: true }));
        if (live) setFigures((prev) => ({ ...prev, [uid]: result }));
      }
    };
    Array.from({ length: 6 }, worker);
    return () => { live = false; };
  }, [ids, month, today, reload]);

  const toggleBlock = async (person) => {
    try {
      await setDoc(paths.registry(person.uid), { blocked: !person.blocked }, { merge: true });
      toast(person.blocked ? t('Акаунт розблоковано') : t('Акаунт заблоковано'));
    } catch {
      toast(t('Не вдалося змінити доступ. Спробуйте ще раз.'), 'error');
    }
  };

  const rows = (people || []).map((p) => ({ ...p, ...figures[p.uid], joined: joined?.[p.uid] || '' }));
  // Суми в різних валютах не складаємо, а показуємо поруч.
  const total = (pick) => {
    const by = {};
    for (const r of rows) if (r.sum) by[r.currency] = (by[r.currency] || 0) + pick(r);
    const parts = Object.entries(by).filter(([, n]) => n).map(([c, n]) => price(n, c));
    return parts.join(' + ') || price(0, 'UAH');
  };
  const loaded = rows.filter((r) => r.sum || r.empty || r.failed).length;
  const failed = rows.filter((r) => r.failed).length;
  const q = search.trim().toLowerCase();
  const shown = rows
    .filter((r) => (filter === 'blocked' ? r.blocked : filter === 'active' ? !r.blocked : filter === 'due' ? r.money?.left > 0 : true))
    .filter((r) => !q || [r.userName, r.email, r.phone, r.coffeeShopName].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => {
      if (sort === 'earned') return (b.sum?.earned || 0) - (a.sum?.earned || 0);
      if (sort === 'shifts') return (b.sum?.worked.length || 0) - (a.sum?.worked.length || 0);
      if (sort === 'left') return (b.money?.left || 0) - (a.money?.left || 0);
      if (sort === 'revenue') return (b.sum?.revenue || 0) - (a.sum?.revenue || 0);
      if (sort === 'joined') return b.joined.localeCompare(a.joined);
      return (a.userName || '').localeCompare(b.userName || '', getLang());
    });

  const exportCsv = () => downloadCsv(`baristaflow-${month}.csv`, toCsv([
    [L("Ім'я"), L("Кав'ярня"), L('Номер телефону'), L('Email'), L('Зареєстровано'), L('Змін'), L('Без каси'), L('Каса'), L('Ставка'), L('Бонус від каси'), L('Премії'), L('Штрафи й нестачі'), L('До виплати'), L('Виплачено'), L('Залишок'), L('Чайові'), L('Статус'), L('Валюта')].map((h) => t(h)),
    ...shown.filter((r) => r.sum).map((r) => [r.userName, r.coffeeShopName, r.phone, r.email, r.joined && toKey(new Date(r.joined)), r.sum.worked.length, r.sum.missing.length, r.sum.revenue, r.sum.base, r.sum.bonus, r.money.bonus, r.money.fines, r.money.due, r.money.paid, r.money.left, r.sum.tips, r.blocked ? t('Заблоковано') : t('Активний'), r.currency]),
  ]));

  if (error) return <section className="card p-6"><h1 className="mb-2 font-bold">{t('Адмін-панель недоступна')}</h1><p className="text-sm text-dim">{error}</p><button type="button" className="btn btn-quiet mt-4" onClick={onExit}>{t('Назад')}</button></section>;
  if (!people) return <Empty>{t('Завантажую список…')}</Empty>;
  const person = openUid && people.find((p) => p.uid === openUid);
  const counts = { all: people.length, blocked: people.filter((p) => p.blocked).length, due: rows.filter((r) => r.money?.left > 0).length };
  counts.active = counts.all - counts.blocked;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold"><Shield className="size-5 text-accent-ink" /> {t('Адмін-панель керування')}</h1>
          <p className="mt-0.5 text-xs text-dim">{t('Аналітика, експорт, фільтри та повне керування акаунтами барист')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-quiet" onClick={exportCsv} disabled={loaded < rows.length || !shown.some((r) => r.sum)}><Download className="size-4" /> {t('Експорт CSV')}</button>
          <button type="button" className="btn btn-quiet" onClick={onExit}><LogOut className="size-4" /> {t('Вийти з адмінки')}</button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <MonthNav month={month} onChange={setMonth} />
        <button type="button" className="icon-btn border border-line bg-sunken" aria-label={t('Оновити суми')} onClick={() => setReload(reload + 1)}><RefreshCw className={`size-4 ${loaded < rows.length ? 'animate-spin' : ''}`} /></button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} tone="text-accent-ink" label={t('Акаунтів')} value={counts.all}>{t('Активних: {0}', counts.active)}</StatCard>
        <StatCard icon={TrendingUp} tone="text-good" label={t('Сумарна каса')} value={total((r) => r.sum.revenue)} />
        <StatCard icon={Wallet} tone="text-warn" label={t('Залишилось виплатити')} value={total((r) => Math.max(0, r.money.left))}>{t('Нараховано {0}, виплачено {1}', total((r) => r.money.due), total((r) => r.money.paid))}</StatCard>
        <StatCard icon={Ban} tone="text-bad" label={t('Заблоковано')} value={counts.blocked} />
      </div>
      {failed > 0 && <p role="alert" className="text-sm text-bad">{t('Не завантажилось записів: {0} з {1}. Суми вище неповні, оновіть їх.', failed, rows.length)}</p>}

      <Signups joined={joined} people={people} today={today} />

      <FeedbackList people={people} onOpen={setOpenUid} />

      <section className="card overflow-hidden" aria-label={t('Баристи')}>
        <div className="space-y-3 border-b border-line p-4 sm:p-5">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`min-h-10 rounded-xl border px-3 text-xs font-semibold ${filter === f.id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-sunken hover:border-accent'}`}>{t(f.label)} ({counts[f.id]})</button>
            ))}
          </div>
          <div className="flex gap-2">
            <label className="relative block min-w-0 flex-1">
              <span className="sr-only">{t('Пошук')}</span>
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-dim" />
              <input type="search" className="field pl-10" placeholder={t("Ім'я, email, телефон...")} value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <select aria-label={t('Сортування')} className="field w-36! shrink-0" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map((x) => <option key={x.id} value={x.id}>{t(x.label)}</option>)}</select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-sunken text-dim">
              <tr>{[t('Бариста / Контакти'), t('Залишок'), t('Нараховано'), t('Змін'), t('Каса'), t('Чайові'), t('Зареєстровано')].map((h) => <th key={h} className="px-3 py-3 font-medium">{h}</th>)}<th className="px-3 py-3 text-right font-medium">{t('Статус / Дія')}</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((r) => (
                <tr key={r.uid} onClick={() => setOpenUid(r.uid)} className="cursor-pointer hover:bg-accent/8">
                  <td className="max-w-48 px-3 py-3">
                    <button type="button" className="block max-w-full truncate text-left font-bold">{r.userName || t('Без імені')}{r.age ? <span className="font-normal text-dim"> ({t('{0} р.', r.age)})</span> : null}{r.uid === user.uid && <span className="font-normal text-dim"> {t('(ви)')}</span>}</button>
                    <span className="block truncate text-xs text-dim">{r.blocked && <b className="text-bad">{t('Блок')} · </b>}{r.coffeeShopName || r.email || '–'}</span>
                  </td>
                  {r.sum ? (
                    <>
                      <td className={`px-3 py-3 font-bold ${r.money.left > 0 ? 'text-accent-ink' : 'text-good'}`}>{r.money.left > 0 ? price(r.money.left, r.currency) : r.money.left < 0 ? t('переплата {0}', price(-r.money.left, r.currency)) : r.money.due ? t('Виплачено') : price(0, r.currency)}</td>
                      <td className="px-3 py-3">{price(r.money.due, r.currency)}</td>
                      <td className="px-3 py-3">{r.sum.worked.length}</td>
                      <td className="px-3 py-3">{price(r.sum.revenue, r.currency)}</td>
                      <td className="px-3 py-3 text-tips">{price(r.sum.tips, r.currency)}</td>
                    </>
                  ) : <td colSpan={5} className="px-3 py-3 text-dim">{r.failed ? t('Не завантажилось') : r.empty ? t('Профіль порожній') : t('Рахую…')}</td>}
                  <td className="px-3 py-3 text-dim">{r.joined ? toKey(new Date(r.joined)).split('-').reverse().join('.') : '–'}</td>
                  <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    {r.uid !== user.uid && <button type="button" onBlur={() => setSure(null)} onClick={() => { if (r.blocked || sure === r.uid) { toggleBlock(r); setSure(null); } else setSure(r.uid); }} className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${r.blocked ? 'border-good/40 bg-good/10 text-good' : 'border-bad/40 bg-bad/10 text-bad'}`}>
                      {r.blocked ? <><Unlock className="size-3.5" /> {t('Розблокувати')}</> : <><Ban className="size-3.5" /> {sure === r.uid ? t('Точно?') : t('Заблокувати')}</>}
                    </button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <Empty>{people.length ? t('За цими фільтрами акаунтів не знайдено.') : t('Поки ніхто не зареєструвався.')}</Empty>}
      </section>

      {person && <Person person={person} joined={joined?.[person.uid]} self={person.uid === user.uid} month={month} today={today} onToggleBlock={toggleBlock} onClose={() => { setOpenUid(null); setReload(reload + 1); }} />}
    </div>
  );
}
