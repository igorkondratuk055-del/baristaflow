import { generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../api/assistant.js';
import { askModel, checkAllowed, checkLimit, checkRegion, readBody, verifyUser } from './assistant.js';

vi.spyOn(console, 'error').mockImplementation(() => {});
const { publicKey, privateKey } = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const token = ({ key = privateKey, aud = 'baristaflow-9183f', exp = '1h', verified = true } = {}) =>
  new SignJWT({ email_verified: verified }).setProtectedHeader({ alg: 'RS256' }).setSubject('anna').setIssuer(`https://securetoken.google.com/${aud}`).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(key);

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const good = reply(200, { candidates: [{ content: { parts: [{ text: 'думки', thought: true }, { text: 'Матча готова' }] } }] });
const ask = (fetcher, key = 'k') => askModel({ messages: [{ role: 'user', text: 'матча' }] }, { key, fetcher });

describe('хто може питати', () => {
  it('свій акаунт проходить', async () => expect(await verifyUser(`Bearer ${await token()}`, publicKey)).toBe('anna'));
  it.each([['без входу', async () => ''], ['чужий підпис', () => token({ key: other.privateKey })], ['інший проєкт', () => token({ aud: 'other' })], ['прострочений', () => token({ exp: '-1h' })]])('%s: відмова', async (_, make) => {
    await expect(verifyUser(`Bearer ${await make()}`, publicKey)).rejects.toMatchObject({ status: 401 });
  });
  it('без підтвердженої пошти: відмова', async () => {
    await expect(verifyUser(`Bearer ${await token({ verified: false })}`, publicKey)).rejects.toMatchObject({ status: 403, code: 'email' });
  });
  it('спам зупиняється, інші люди не страждають', () => {
    for (let i = 0; i < 8; i++) checkLimit('spam', 1000);
    expect(() => checkLimit('spam', 1000)).toThrow('limit');
    expect(() => checkLimit('anna', 1000)).not.toThrow();
    expect(() => checkLimit('spam', 62_000)).not.toThrow();
  });
});

describe('захист ліміту ШІ', () => {
  const profile = (fields, status = 200) => async () => reply(status, { fields });
  const adult = { aiAdult: { booleanValue: true } };
  it('пускає лише того, хто підтвердив 18 років', async () => {
    await checkAllowed('anna', 'Bearer t', profile(adult));
    await checkAllowed('anna', 'Bearer t', profile({ ...adult, age: { stringValue: '20' } }));
    for (const bad of [{}, undefined, { aiAdult: { booleanValue: false } }, { ...adult, age: { stringValue: '17' } }, { ...adult, age: { integerValue: '16' } }]) {
      await expect(checkAllowed('anna', 'Bearer t', profile(bad))).rejects.toMatchObject({ code: 'age' });
    }
  });
  it('заблокований, без профілю чи збій бази: ШІ не питаємо', async () => {
    await expect(checkAllowed('anna', 'Bearer t', profile(null, 403))).rejects.toMatchObject({ code: 'blocked' });
    await expect(checkAllowed('anna', 'Bearer t', profile(null, 404))).rejects.toMatchObject({ code: 'age' });
    await expect(checkAllowed('anna', 'Bearer t', profile(null, 500))).rejects.toMatchObject({ status: 503 });
  });
  it('країни, де безкоштовний ШІ заборонено', () => {
    for (const ok of ['UA', 'MD', 'US']) expect(() => checkRegion(ok)).not.toThrow();
    for (const no of ['PL', 'DE', 'CZ', 'ES', 'IT', 'CH', 'GB', 'NO', 'RU', '', null, 'xx']) expect(() => checkRegion(no), no).toThrow('region');
  });
  it('без входу до ШІ не доходить жоден запит', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    GET(new Request('https://x/api/assistant?check=0'));
    expect((await POST(new Request('https://x/api/assistant', { method: 'POST', body: '{}' }))).status).toBe(401);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('запит до ШІ', () => {
  it('приймає лише репліки людини й помічника', () => {
    const { messages } = readBody({ messages: [{ role: 'model', text: 'a' }, { role: 'system', text: 'злам' }, { role: 'user', text: 'x'.repeat(9000) }] });
    expect(messages).toHaveLength(1);
    expect(messages[0].text).toHaveLength(600);
    expect(() => readBody({ messages: [] })).toThrow('empty');
  });
  it('без ключа чесно каже, що не підключено', async () => { await expect(ask(null, '')).rejects.toMatchObject({ code: 'not_connected' }); });
  it('повертає відповідь без внутрішніх думок', async () => expect((await ask(async () => good)).text).toBe('Матча готова'));
  it('на вичерпаному ліміті бере наступну модель', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(reply(429, {})).mockResolvedValueOnce(good);
    expect((await ask(fetcher)).model).toBe('gemini-3.5-flash-lite');
  });
  it('якщо модель мовчить, відповідає наступна', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(good);
    const answer = ask(fetcher);
    await vi.advanceTimersByTimeAsync(3500);
    vi.useRealTimers();
    expect((await answer).model).toBe('gemini-3.5-flash-lite');
  });
  it('коли відмовили всі, каже причину', async () => {
    const fetcher = vi.fn().mockImplementation(async () => reply(429, {}));
    await expect(ask(fetcher)).rejects.toMatchObject({ code: 'ai_limit' });
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('поганий ключ не перебирає моделі', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(400, { error: { message: 'API key not valid' } }));
    await expect(ask(fetcher)).rejects.toMatchObject({ code: 'bad_key' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('ключ іде в заголовку, а не в адресі', async () => {
    const fetcher = vi.fn().mockResolvedValue(good);
    await ask(fetcher, 'секрет1');
    expect(fetcher.mock.calls[0][0]).not.toContain('секрет1');
  });
});
