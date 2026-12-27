import { describe, expect, it, vi } from 'vitest';
import { loadFeedback, toTelegram } from './feedback.js';

vi.spyOn(console, 'error').mockImplementation(() => {});
const doc = (over = {}) => async () => ({ ok: true, json: async () => ({ createTime: new Date().toISOString(), fields: { kind: { stringValue: 'idea' }, text: { stringValue: 'Темна тема' } }, ...over }) });
const env = (fetcher) => ({ token: 'T', chat: '42', fetcher });

describe('пропозиції', () => {
  it('читає своє повідомлення токеном людини', async () => {
    const fetcher = vi.fn(doc());
    expect(await loadFeedback('anna', 'anna_20000_0', 'Bearer x', { fetcher })).toEqual({ kind: 'idea', text: 'Темна тема' });
    expect(fetcher.mock.calls[0][1].headers.authorization).toBe('Bearer x');
  });
  it.each(['bohdan_20000_0', 'anna_1_0/../../x', 'anna', undefined])('чужий або хибний номер %s: відмова', async (id) => {
    const fetcher = vi.fn();
    await expect(loadFeedback('anna', id, 'Bearer x', { fetcher })).rejects.toMatchObject({ status: 400 });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('старе повідомлення повторно не йде', async () => {
    await expect(loadFeedback('anna', 'anna_1_0', 'x', { fetcher: doc({ createTime: '2020-01-01T00:00:00Z' }) })).rejects.toMatchObject({ status: 409 });
  });
  it('без бота мовчить, із ботом надсилає один раз', async () => {
    const fetcher = vi.fn(async () => ({ ok: true }));
    expect(await toTelegram('a', { kind: 'idea', text: 'x' }, { token: '', chat: '', fetcher })).toBe('not_connected');
    await toTelegram('a', { kind: 'problem', text: 'не рахує' }, env(fetcher));
    await toTelegram('a', { kind: 'problem', text: 'не рахує' }, env(fetcher));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ chat_id: '42', text: expect.stringContaining('не рахує') });
  });
  it('після помилки Telegram можна надіслати ще раз', async () => {
    await expect(toTelegram('b', { kind: 'idea', text: 'x' }, env(async () => ({ ok: false, status: 401 })))).rejects.toMatchObject({ code: 'telegram' });
    expect(await toTelegram('b', { kind: 'idea', text: 'x' }, env(async () => ({ ok: true })))).toBe('sent');
  });
});
