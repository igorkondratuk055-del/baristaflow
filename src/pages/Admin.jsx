import { useEffect, useMemo, useState } from 'react';
import { documentId, getDoc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Ban, Download, LogOut, Mail, Phone, RefreshCw, Search, Unlock } from 'lucide-react';
import { paths } from '../firebase.js';
import { makeActions, useUserData } from '../useUserData.js';
import { dayLabel, monthLabel, monthOf, monthRange, plural, shiftsWord, toKey } from '../lib/dates.js';
import { DEFAULT_TERMS, settle, summarizeMonth, termsAt, toCsv, uah } from '../lib/payroll.js';
import { termsText } from '../lib/assistant.js';
import Calendar from '../components/Calendar.jsx';
import DayModal from '../components/DayModal.jsx';
import Payouts from '../components/Payouts.jsx';
import { PayTermsForm } from '../components/TermsForm.jsx';
import { downloadCsv, Empty, MonthNav, Row, Sheet, useToast } from '../components/ui.jsx';

const FILTERS = [{ id: 'all', label: 'Усі' }, { id: 'due', label: 'Не виплачено' }, { id: 'blocked', label: 'Заблоковані' }];
const SORTS = [{ id: 'name', label: "За ім'ям" }, { id: 'earned', label: 'За зарплатою' }, { id: 'left', label: 'За залишком' }, { id: 'revenue', label: 'За касою' }];

const seen = (iso) => {
  const d = new Date(iso);
  return iso && !Number.isNaN(d.getTime()) ? dayLabel(toKey(d)) : 'невідомо';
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
  return { sum, money: settle(sum.earned, payoutDocs.docs.map((d) => d.data()), month) };
}

function Person({ person, month: initialMonth, today, onToggleBlock, onClose }) {
  const toast = useToast();
  const data = useUserData(person.uid);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState(null);
  const [editTerms, setEditTerms] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const actions = useMemo(() => makeActions(person.uid, 'admin', (m) => toast(m, 'error')), [person.uid, toast]);
  const sum = summarizeMonth(month, data.settings, data.shifts, today);
  const money = settle(sum.earned, data.payouts, month);

  return (
    <Sheet wide title={person.userName || 'Без імені'} subtitle={[person.coffeeShopName, `останній вхід: ${seen(person.lastActive)}`].filter(Boolean).join(', ')} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        {person.phone && <a className="btn btn-quiet" href={`tel:${person.phone.replace(/[^\d+]/g, '')}`}><Phone className="size-4" /> {person.phone}</a>}
        {person.email && <a className="btn btn-quiet min-w-0" href={`mailto:${encodeURIComponent(person.email)}`}><Mail className="size-4 shrink-0" /> <span className="truncate">{person.email}</span></a>}
      </div>
      {data.status === 'loading' && <Empty>Завантажую записи…</Empty>}
      {data.status === 'missing' && <Empty>Ця людина ще не заповнила профіль, тому рахувати нічого.</Empty>}
      {data.status === 'denied' && <Empty>База не дала доступу до записів. Перевірте правила Firestore.</Empty>}
      {data.status === 'ready' && (
        <div className="space-y-5">
          <MonthNav month={month} onChange={setMonth} />
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Row label={shiftsWord(sum.worked.length)} value={`каса ${uah(sum.revenue)}`} />
              <Row label="Ставка" value={uah(sum.base)} />
              <Row label="Відсоток від каси" value={`+${uah(sum.bonus)}`} tone="text-good" />
              <Row strong label="Зароблено" value={uah(sum.earned)} />
              {sum.missing.length > 0 && <p className="text-sm text-warn">Каса не записана: {sum.missing.length} {plural(sum.missing.length, 'день', 'дні', 'днів')}.</p>}
            </div>
            <Payouts month={month} monthName={monthLabel(month)} today={today} settlement={money} actions={actions} />
          </div>
          <div>
            <p className="mb-2 text-sm text-dim">Натисніть на день, щоб виправити запис.</p>
            <Calendar month={month} settings={data.settings} shifts={data.shifts} today={today} onPick={setDay} />
          </div>
          <div className="rounded-xl bg-sunken p-4">
            <p className="mb-3 text-sm">{termsText(termsAt(data.settings, today))}</p>
            <button type="button" className="btn btn-quiet" onClick={() => setEditTerms(true)}>Змінити умови оплати</button>
          </div>
        </div>
      )}
      <div className="mt-5 border-t border-line pt-4">
        {person.blocked ? (
          <button type="button" className="btn btn-quiet w-full" onClick={() => onToggleBlock(person)}><Unlock className="size-4" /> Розблокувати акаунт</button>
        ) : (
          <>
            <button type="button" className="btn btn-danger w-full" onClick={() => (confirmBlock ? onToggleBlock(person) : setConfirmBlock(true))}><Ban className="size-4" /> {confirmBlock ? 'Точно заблокувати?' : 'Заблокувати акаунт'}</button>
            {confirmBlock && <p className="mt-2 text-sm text-dim">Людина втратить доступ до застосунку, записи залишаться. Блокування можна зняти.</p>}
          </>
        )}
      </div>
      {day && <DayModal day={day} settings={data.settings} shifts={data.shifts} onClose={() => setDay(null)} onSave={(k, s) => { actions.saveShift(k, s); toast('Запис змінено'); }} onReset={(k) => { actions.resetShift(k); toast('Запис стерто'); }} />}
      {editTerms && (
        <Sheet title="Умови оплати" subtitle={person.userName} onClose={() => setEditTerms(false)}>
          <PayTermsForm settings={data.settings} today={today} onSave={(patch) => { actions.saveSettings(patch); setEditTerms(false); toast('Умови оплати збережено'); }} />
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
  const [sort, setSort] = useState('name');
  const [openUid, setOpenUid] = useState(null);

  useEffect(() => onSnapshot(
    paths.registryAll(),
    (snap) => { setPeople(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))); setError(''); },
    () => setError('База не віддала список. Перевірте, чи опубліковані правила з файлу firestore.rules і чи є ваш ID у колекції admins.')
  ), []);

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
      toast(person.blocked ? 'Акаунт розблоковано' : 'Акаунт заблоковано');
    } catch {
      toast('Не вдалося змінити доступ. Спробуйте ще раз.', 'error');
    }
  };

  const rows = (people || []).map((p) => ({ ...p, ...figures[p.uid] }));
  const total = (pick) => rows.reduce((s, r) => s + (r.sum ? pick(r) : 0), 0);
  const loaded = rows.filter((r) => r.sum || r.empty || r.failed).length;
  const failed = rows.filter((r) => r.failed).length;
  const q = search.trim().toLowerCase();
  const shown = rows
    .filter((r) => (filter === 'blocked' ? r.blocked : filter === 'due' ? r.money?.left > 0 : true))
    .filter((r) => !q || [r.userName, r.email, r.phone, r.coffeeShopName].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => {
      if (sort === 'earned') return (b.sum?.earned || 0) - (a.sum?.earned || 0);
      if (sort === 'left') return (b.money?.left || 0) - (a.money?.left || 0);
      if (sort === 'revenue') return (b.sum?.revenue || 0) - (a.sum?.revenue || 0);
      return (a.userName || '').localeCompare(b.userName || '', 'uk');
    });

  const exportCsv = () => downloadCsv(`baristaflow-${month}.csv`, toCsv([
    ["Ім'я", "Кав'ярня", 'Телефон', 'Пошта', 'Змін', 'Без каси', 'Каса', 'Ставка', 'Відсоток від каси', 'Премії', 'Штрафи', 'До виплати', 'Виплачено', 'Залишок', 'Чайові', 'Доступ'],
    ...shown.filter((r) => r.sum).map((r) => [r.userName, r.coffeeShopName, r.phone, r.email, r.sum.worked.length, r.sum.missing.length, r.sum.revenue, r.sum.base, r.sum.bonus, r.money.bonus, r.money.fines, r.money.due, r.money.paid, r.money.left, r.sum.tips, r.blocked ? 'Заблоковано' : 'Активний']),
  ]));

  if (error) return <section className="card p-6"><h1 className="mb-2 font-bold">Інтерфейс розробника недоступний</h1><p className="text-sm text-dim">{error}</p><button type="button" className="btn btn-quiet mt-4" onClick={onExit}>Назад</button></section>;
  if (!people) return <Empty>Завантажую список…</Empty>;
  const person = openUid && people.find((p) => p.uid === openUid);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full items-center justify-between">
          <h1 className="text-xl font-bold">Інтерфейс розробника</h1>
          <button type="button" className="btn text-dim hover:text-ink" onClick={onExit}><LogOut className="size-4" /> Закрити</button>
        </div>
        <MonthNav month={month} onChange={setMonth} />
        <div className="flex gap-2">
          <button type="button" className="btn btn-quiet px-3" aria-label="Оновити суми" onClick={() => setReload(reload + 1)}><RefreshCw className={`size-4 ${loaded < rows.length ? 'animate-spin' : ''}`} /></button>
          <button type="button" className="btn btn-quiet" onClick={exportCsv} disabled={loaded < rows.length || !shown.some((r) => r.sum)}><Download className="size-4" /> Таблиця</button>
        </div>
      </div>

      <section className="card grid grid-cols-2 gap-x-6 gap-y-4 p-5 lg:grid-cols-4" aria-label="Підсумок місяця">
        <div className="col-span-2 lg:col-span-1"><p className="text-sm text-dim">Залишилось виплатити</p><p className="text-2xl font-bold text-accent-ink">{uah(total((r) => Math.max(0, r.money.left)))}</p></div>
        <div><p className="text-sm text-dim">Нараховано</p><p className="text-lg font-bold">{uah(total((r) => r.money.due))}</p></div>
        <div><p className="text-sm text-dim">Виплачено</p><p className="text-lg font-bold">{uah(total((r) => r.money.paid))}</p></div>
        <div><p className="text-sm text-dim">Каса барист</p><p className="text-lg font-bold">{uah(total((r) => r.sum.revenue))}</p></div>
      </section>
      {failed > 0 && <p role="alert" className="text-sm text-bad">Не вдалося завантажити записи {failed} з {rows.length}. Суми вище неповні, натисніть «Оновити».</p>}

      <section className="card overflow-hidden" aria-label="Баристи">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Пошук</span>
            <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-dim" />
            <input type="search" className="field pl-10" placeholder="Ім'я, кав'ярня, телефон або пошта" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select aria-label="Сортування" className="field sm:w-44" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          <div className="no-scrollbar flex gap-2 overflow-x-auto sm:col-span-2">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${filter === f.id ? 'border-accent bg-accent text-on-accent' : 'border-line text-dim hover:text-ink'}`}>{f.label}</button>
            ))}
          </div>
        </div>

        <div className="hidden grid-cols-[1.6fr_0.6fr_1fr_1fr_1fr] gap-4 border-b border-line px-5 py-2.5 text-sm text-dim md:grid" aria-hidden="true">
          <span>Бариста</span><span className="text-right">Змін</span><span className="text-right">Каса</span><span className="text-right">Нараховано</span><span className="text-right">Залишок</span>
        </div>
        <ul className="divide-y divide-line">
          {shown.map((r) => (
            <li key={r.uid}>
              <button type="button" onClick={() => setOpenUid(r.uid)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left hover:bg-sunken md:grid-cols-[1.6fr_0.6fr_1fr_1fr_1fr]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.userName || 'Без імені'}{r.uid === user.uid && <span className="font-normal text-dim"> (ви)</span>}</span>
                  <span className="block truncate text-sm text-dim">{r.blocked ? <span className="text-bad">Заблоковано</span> : r.coffeeShopName || r.email || 'Кав’ярня не вказана'}</span>
                </span>
                {r.sum ? (
                  <>
                    <span className="hidden text-right md:block">{r.sum.worked.length}</span>
                    <span className="hidden text-right md:block">{uah(r.sum.revenue)}</span>
                    <span className="hidden text-right md:block">{uah(r.money.due)}</span>
                    <span className="text-right">
                      <span className={`font-bold ${r.money.left > 0 ? 'text-accent-ink' : 'text-good'}`}>{r.money.left > 0 ? uah(r.money.left) : r.money.left < 0 ? `+${uah(-r.money.left)}` : r.money.due ? 'Виплачено' : uah(0)}</span>
                      <span className="block text-sm text-dim md:hidden">{shiftsWord(r.sum.worked.length)}</span>
                    </span>
                  </>
                ) : (
                  <span className="text-right text-sm text-dim md:col-span-4">{r.failed ? 'Не завантажилось' : r.empty ? 'Профіль порожній' : 'Рахую…'}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <Empty>{people.length ? 'Нікого не знайдено. Змініть пошук або фільтр.' : 'Поки ніхто не зареєструвався.'}</Empty>}
      </section>

      {person && <Person person={person} month={month} today={today} onToggleBlock={toggleBlock} onClose={() => { setOpenUid(null); setReload(reload + 1); }} />}
    </div>
  );
}
