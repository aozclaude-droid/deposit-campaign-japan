(function () {
  'use strict';
  const escape = value => String(value == null ? '' : value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let data, pending, rendered = '';
  async function render() {
    const panel = document.querySelector('#institutionDetailPanel');
    const name = document.querySelector('#institutionDetailTitle')?.textContent.trim();
    if (!panel || !name || name === rendered || name === '金融機関の詳細') return;
    if (!pending) pending = fetch('r1_data/normal_rate_product_catalog.json?v=20261203-5', {cache:'no-store'}).then(r => {if (!r.ok) throw Error(r.status); return r.json();});
    try { data = await pending; } catch (e) { console.error('金利条件の補足資料を取得できません', e); pending = null; return; }
    if (document.querySelector('#institutionDetailTitle')?.textContent.trim() !== name) return;
    rendered = name;
    document.querySelector('#normalRateProductCatalog')?.remove();
    const rows = data.records.filter(r => r.institution_name === name);
    if (!rows.length) return;
    const section = document.createElement('section'); section.id = 'normalRateProductCatalog'; section.className = 'institution-subpanel';
    section.innerHTML = '<h3>金利算式・条件の補足</h3><p class="muted">変動型・積金、基準金利未公表の上乗せ式、数値のない商品説明を原文に沿って表示しています。単一の固定金利へ変換できない条件はランキングに含めません。</p><div style="overflow-x:auto"><table class="data-table"><thead><tr><th>商品</th><th>期間・金利算式</th><th>対象・金額</th><th>確認根拠</th></tr></thead><tbody>' + rows.map(r => {
      const v = r.conditions || {}, formula = v.formula || v.custom_formula || (v.rate != null ? '年' + v.rate + '％' : '本資料に数値記載なし');
      const url = /^https?:\/\//.test(r.source_url || '') ? '<a target="_blank" rel="noopener" href="' + escape(r.source_url) + '">公式資料</a>' : '';
      return '<tr><th>'+escape(r.product_label)+'</th><td>'+escape(v.term || (v.months ? v.months+'か月' : ''))+'<br>'+escape(formula)+'</td><td>'+escape(r.eligibility_conditions)+'<br>'+escape(r.deposit_amount)+'</td><td>'+url+'<br>'+escape(r.observed_on || r.verified_on)+'取得<br>'+escape(r.review_notes)+'</td></tr>';
    }).join('') + '</tbody></table></div>';
    panel.appendChild(section);
  }
  function start() {new MutationObserver(render).observe(document.body,{childList:true,subtree:true}); render();}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true}); else start();
})();
