(function (global) {
  'use strict';
  const pending = new Map();
  async function checkedJSON(response) {
    if (!response.ok) throw new Error(`通常金利データの取得に失敗しました（${response.status}）`);
    return response.json();
  }
  async function read(response) {
    const payload = await checkedJSON(response);
    if (!payload || payload.storage !== 'partitioned-base-rate-history') return payload;
    if (payload.schema_version !== '2.0' || !Array.isArray(payload.parts) || !Number.isInteger(payload.record_count)) throw new Error('通常金利履歴の構成情報が不正です');
    const base = new URL(response.url, global.location.href);
    if (payload.parts.some(p => !Number.isInteger(p.record_count) || p.record_count < 0 || !Number.isInteger(p.bytes) || p.bytes < 2) || payload.parts.reduce((n,p)=>n+p.record_count,0)!==payload.record_count) throw new Error('通常金利履歴の構成件数が一致しません');
    const key = base.origin + base.pathname + '|' + JSON.stringify([payload.record_count,payload.parts]);
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      const results = new Array(payload.parts.length); let next = 0;
      await Promise.all(Array.from({length: Math.min(4, payload.parts.length)}, async () => {
        while (next < payload.parts.length) {
          const index = next++, part = payload.parts[index];
          if (!/^base_rate_history_parts\/[a-f0-9-]+\.json$/.test(part.path) || !/^[a-f0-9]{64}$/.test(part.sha256)) throw new Error('通常金利履歴の分割ファイル名が不正です');
          const url = new URL(part.path, base);
          if (url.origin !== base.origin) throw new Error('通常金利履歴の取得先が一致しません');
          const res = await fetch(url.href, {cache:'force-cache'});
          if (!res.ok) throw new Error(`通常金利履歴の一部を取得できません（${res.status}）`);
          const bytes = await res.arrayBuffer();
          if (bytes.byteLength !== part.bytes) throw new Error('通常金利履歴のファイル容量が一致しません');
          if (global.crypto && global.crypto.subtle) {
            const digest = await global.crypto.subtle.digest('SHA-256', bytes);
            const hash = Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,'0')).join('');
            if (hash !== part.sha256) throw new Error('通常金利履歴の整合性を確認できません');
          }
          const rows = JSON.parse(new TextDecoder().decode(bytes));
          if (!Array.isArray(rows) || rows.length !== part.record_count) throw new Error('通常金利履歴の分割件数が一致しません');
          results[index] = rows;
        }
      }));
      const rows = results.flat();
      if (rows.length !== payload.record_count) throw new Error('通常金利履歴の総件数が一致しません');
      return rows;
    })();
    pending.set(key, work);
    try { return await work; } catch (error) { pending.delete(key); throw error; }
  }
  global.DepositHistory = Object.freeze({read});
})(window);
